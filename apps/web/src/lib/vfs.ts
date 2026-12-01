import { useSyncExternalStore } from 'react'
import { PROFILE } from '@/config/profile'

/**
 * Shared virtual filesystem for the desktop.
 *
 * One singleton store backs the Terminal, the Files app and the Trash app, so a
 * file created with `touch` shows up in Files and anything removed from either
 * ends up in the Trash. The tree is persisted to localStorage so it survives
 * closing windows and reloading the page.
 */

export type FsFileKind = 'text' | 'image' | 'pdf' | 'link'

export interface FsFile {
  type: 'file'
  content: string
  /** Hint for the Files app about how to open/preview the file. */
  kind?: FsFileKind
  /** Source URL for images (the file "content" stays empty). */
  src?: string
  /** External URL (https://…) or in-desktop app link (app://<id>) to open. */
  href?: string
}

export interface FsDir {
  type: 'dir'
  children: Record<string, FsNode>
}

export type FsNode = FsFile | FsDir

export interface TrashEntry {
  id: string
  name: string
  originalPath: string
  deletedAt: string
  node: FsNode
}

export interface ShellState {
  root: FsNode
  cwd: string[]
  trash: TrashEntry[]
}

export const HOME_PARTS = ['home', PROFILE.username]
export const HOME_PATH = `/${HOME_PARTS.join('/')}`
const DESKTOP_PARTS = [...HOME_PARTS, 'Desktop']

const STORAGE_KEY = 'ub-vfs-v1'
const LEGACY_FOLDER_KEY = 'ub-folders'

/** Directories that `rm` refuses to remove so the shell can never strand itself. */
const PROTECTED_PATHS = new Set(['', '/', '/home', HOME_PATH, `/${DESKTOP_PARTS.join('/')}`])

// ---------------------------------------------------------------------------
// Tree construction
// ---------------------------------------------------------------------------

function dir(children: Record<string, FsNode> = {}): FsDir {
  return { type: 'dir', children }
}

function file(content: string, extra: Partial<Omit<FsFile, 'type' | 'content'>> = {}): FsFile {
  return { type: 'file', content, ...extra }
}

function basename(url: string): string {
  const last = url.split('/').filter(Boolean).pop()
  return last || url
}

export function createInitialShell(): ShellState {
  const projectDirs: Record<string, FsNode> = {}
  for (const proj of PROFILE.projects) {
    const files: Record<string, FsNode> = {
      'README.md': file(
        [
          `# ${proj.title} (${proj.date})`,
          '',
          proj.summary,
          '',
          `Stack: ${proj.techStack.join(', ')}`,
          proj.repoUrl ? `Repo: ${proj.repoUrl}` : '',
          proj.liveUrl ? `Live: ${proj.liveUrl}` : '',
        ]
          .filter((line, idx, arr) => line !== '' || idx === 0 || arr[idx - 1] !== '')
          .join('\n'),
        { kind: 'text' },
      ),
    }
    if (proj.repoUrl) {
      files['open-on-github.url'] = file('', { kind: 'link', href: proj.repoUrl })
    }
    if (proj.liveUrl) {
      files['live-demo.url'] = file('', { kind: 'link', href: proj.liveUrl })
    }
    projectDirs[proj.slug] = dir(files)
  }

  const pictures: Record<string, FsNode> = {}
  for (const src of [PROFILE.avatarUrl, '/images/profile/Moon2.jpeg']) {
    pictures[basename(src)] = file('', { kind: 'image', src })
  }
  for (const proj of PROFILE.projects) {
    if (proj.image) pictures[basename(proj.image)] = file('', { kind: 'image', src: proj.image })
  }

  return {
    cwd: [...HOME_PARTS],
    trash: [],
    root: dir({
      home: dir({
        [PROFILE.username]: dir({
          'about.txt': file(`${PROFILE.fullName} — ${PROFILE.role}\n${PROFILE.bio.join('\n\n')}`),
          'skills.txt': file(
            [...PROFILE.languagesAndTools, ...PROFILE.frameworksAndLibraries].join(', '),
          ),
          'contact.txt': file(
            `Email: ${PROFILE.email}\nPhone: ${PROFILE.phone}\nGitHub: ${PROFILE.githubUrl}`,
          ),
          'README.md': file(
            [
              `# Welcome to ${PROFILE.firstName}'s desktop`,
              '',
              'This is a real (virtual) filesystem shared by the Terminal, Files and Trash apps.',
              'Try in the Terminal:  ls → cd Projects → cat portfolio-website/README.md',
              'Files you create with `touch`/`echo >` persist until you delete them.',
            ].join('\n'),
            { kind: 'text' },
          ),
          Desktop: dir(),
          Documents: dir({
            'cv.txt': file('Open Documents/CV.pdf or About Moon → Resume to view the full PDF.'),
            'CV.pdf': file('', { kind: 'pdf', href: PROFILE.resumeUrl }),
            'motion-notes.url': file('', { kind: 'link', href: 'app://motion' }),
          }),
          Pictures: dir(pictures),
          Projects: dir(projectDirs),
        }),
      }),
    }),
  }
}

// ---------------------------------------------------------------------------
// Path helpers (pure)
// ---------------------------------------------------------------------------

export function resolvePath(cwd: string[], rawPath = ''): string[] {
  if (!rawPath || rawPath === '~') return [...HOME_PARTS]
  const expanded = rawPath.startsWith('~/') ? `${HOME_PATH}/${rawPath.slice(2)}` : rawPath
  const base = expanded.startsWith('/') ? [] : [...cwd]
  for (const part of expanded.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') base.pop()
    else base.push(part)
  }
  return base
}

export function formatPath(parts: string[]): string {
  return `/${parts.join('/')}`
}

export function formatPromptPath(cwd: string[]): string {
  const full = formatPath(cwd)
  if (full === HOME_PATH) return '~'
  if (full.startsWith(`${HOME_PATH}/`)) return `~${full.slice(HOME_PATH.length)}`
  return full || '/'
}

export function getNode(root: FsNode, parts: string[]): FsNode | null {
  let curr: FsNode = root
  for (const part of parts) {
    if (curr.type !== 'dir') return null
    const next: FsNode | undefined = curr.children[part]
    if (!next) return null
    curr = next
  }
  return curr
}

function getParentAndName(root: FsNode, parts: string[]) {
  if (parts.length === 0) return null
  const name = parts[parts.length - 1]
  const parent = getNode(root, parts.slice(0, -1))
  if (parent?.type !== 'dir') return null
  return { parent, name }
}

export function isBinaryFile(node: FsNode): boolean {
  return node.type === 'file' && (node.kind === 'image' || node.kind === 'pdf')
}

// ---------------------------------------------------------------------------
// Mutations (pure with respect to `state`; they edit the tree in place)
// ---------------------------------------------------------------------------

export type VfsResult = { ok: true } | { ok: false; error: string }

export function writeTextFile(state: ShellState, parts: string[], content: string): VfsResult {
  if (parts.length === 0) return { ok: false, error: 'No file specified' }
  const loc = getParentAndName(state.root, parts)
  if (!loc) return { ok: false, error: `bash: ${parts[parts.length - 1]}: No such directory` }
  const existing = loc.parent.children[loc.name]
  if (existing?.type === 'dir') return { ok: false, error: `bash: ${loc.name}: Is a directory` }
  loc.parent.children[loc.name] = { ...existing, type: 'file', content }
  return { ok: true }
}

export function makeDirectory(state: ShellState, parts: string[]): VfsResult {
  if (parts.length === 0) return { ok: false, error: 'mkdir: missing operand' }
  const name = parts[parts.length - 1]
  const loc = getParentAndName(state.root, parts)
  if (!loc)
    return {
      ok: false,
      error: `mkdir: cannot create directory '${name}': No such parent directory`,
    }
  if (loc.parent.children[loc.name])
    return { ok: false, error: `mkdir: cannot create directory '${name}': File exists` }
  loc.parent.children[loc.name] = dir()
  return { ok: true }
}

export function createEmptyFile(state: ShellState, parts: string[]): VfsResult {
  if (parts.length === 0) return { ok: false, error: 'touch: missing operand' }
  const name = parts[parts.length - 1]
  const loc = getParentAndName(state.root, parts)
  if (!loc) return { ok: false, error: `touch: cannot touch '${name}': No such directory` }
  if (!loc.parent.children[loc.name]) loc.parent.children[loc.name] = file('')
  return { ok: true }
}

function ensureCwdExists(state: ShellState) {
  const node = getNode(state.root, state.cwd)
  if (node?.type !== 'dir') state.cwd = [...HOME_PARTS]
}

/** Move a node into the Trash (like pressing Delete in Files). */
export function trashNode(state: ShellState, parts: string[]): VfsResult {
  if (parts.length === 0) return { ok: false, error: 'rm: missing operand' }
  const name = parts[parts.length - 1]
  const path = formatPath(parts)
  if (PROTECTED_PATHS.has(path))
    return {
      ok: false,
      error: `rm: cannot remove '${name}': Permission denied (protected directory)`,
    }
  const loc = getParentAndName(state.root, parts)
  if (!loc?.parent.children[loc.name])
    return { ok: false, error: `rm: cannot remove '${name}': No such file or directory` }

  const [node] = [loc.parent.children[loc.name]]
  delete loc.parent.children[loc.name]
  state.trash.unshift({
    id: `trash-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    originalPath: path,
    deletedAt: new Date().toISOString(),
    node,
  })
  ensureCwdExists(state)
  return { ok: true }
}

/** Delete a node forever (like Shift+Delete). */
export function permanentlyDelete(state: ShellState, parts: string[]): VfsResult {
  if (parts.length === 0) return { ok: false, error: 'rm: missing operand' }
  const name = parts[parts.length - 1]
  if (PROTECTED_PATHS.has(formatPath(parts)))
    return {
      ok: false,
      error: `rm: cannot remove '${name}': Permission denied (protected directory)`,
    }
  const loc = getParentAndName(state.root, parts)
  if (!loc?.parent.children[loc.name])
    return { ok: false, error: `rm: cannot remove '${name}': No such file or directory` }
  delete loc.parent.children[loc.name]
  ensureCwdExists(state)
  return { ok: true }
}

export function restoreFromTrash(state: ShellState, id: string): VfsResult {
  const idx = state.trash.findIndex((t) => t.id === id)
  if (idx === -1) return { ok: false, error: 'Item is no longer in the Trash' }
  const entry = state.trash[idx]
  const parts = resolvePath([], entry.originalPath)
  const parent = getNode(state.root, parts.slice(0, -1))
  if (parent?.type !== 'dir') return { ok: false, error: 'The original folder no longer exists' }
  if (parent.children[entry.name])
    return {
      ok: false,
      error: `'${entry.name}' already exists in ${formatPromptPath(parts.slice(0, -1))}`,
    }

  parent.children[entry.name] = entry.node
  state.trash.splice(idx, 1)
  return { ok: true }
}

export function deleteTrashEntry(state: ShellState, id: string) {
  state.trash = state.trash.filter((t) => t.id !== id)
}

export function emptyTrash(state: ShellState) {
  state.trash = []
}

// ---------------------------------------------------------------------------
// Terminal command layer
// ---------------------------------------------------------------------------

function renderTree(node: FsNode, prefix = ''): string[] {
  if (node.type !== 'dir') return []
  const names = Object.keys(node.children).sort()
  const out: string[] = []
  names.forEach((name, idx) => {
    const isLast = idx === names.length - 1
    const child = node.children[name]
    out.push(`${prefix}${isLast ? '└── ' : '├── '}${name}${child.type === 'dir' ? '/' : ''}`)
    if (child.type === 'dir') {
      out.push(...renderTree(child, `${prefix}${isLast ? '    ' : '│   '}`))
    }
  })
  return out
}

/** Returns the terminal output, or `null` when the command is not a filesystem command. */
export function runVfsCommand(state: ShellState, raw: string): string | null {
  // Handle echo redirection: echo hello > file.txt or >> file.txt
  const redir = raw.match(/^echo\s+(.+?)\s*(>>|>)\s*(\S+)$/)
  if (redir) {
    const text = redir[1].replace(/^["']|["']$/g, '')
    const append = redir[2] === '>>'
    const targetParts = resolvePath(state.cwd, redir[3])
    const existing = getNode(state.root, targetParts)
    if (existing?.type === 'dir') return `bash: ${redir[3]}: Is a directory`
    const nextContent = append && existing?.type === 'file' ? `${existing.content}\n${text}` : text
    const result = writeTextFile(state, targetParts, nextContent)
    return result.ok ? '' : result.error
  }

  const [cmd, ...args] = raw.trim().split(/\s+/)
  const first = args[0]

  switch (cmd) {
    case 'pwd':
      return formatPath(state.cwd)
    case 'cd': {
      const target = resolvePath(state.cwd, first ?? '~')
      const node = getNode(state.root, target)
      if (!node) return `cd: ${first}: No such file or directory`
      if (node.type !== 'dir') return `cd: ${first}: Not a directory`
      state.cwd = target
      return ''
    }
    case 'ls': {
      const target = resolvePath(state.cwd, first && !first.startsWith('-') ? first : '.')
      const node = getNode(state.root, target)
      if (!node) return `ls: cannot access '${first}': No such file or directory`
      if (node.type === 'file') return target[target.length - 1] ?? ''
      return Object.keys(node.children)
        .sort()
        .map((name) => (node.children[name].type === 'dir' ? `${name}/` : name))
        .join('   ')
    }
    case 'cat': {
      if (!first) return 'cat: missing file operand'
      const node = getNode(state.root, resolvePath(state.cwd, first))
      if (!node) return `cat: ${first}: No such file or directory`
      if (node.type === 'dir') return `cat: ${first}: Is a directory`
      if (isBinaryFile(node)) return `cat: ${first}: Binary file (open it from the Files app)`
      return node.content
    }
    case 'mkdir':
      return withResult(makeDirectory(state, resolvePath(state.cwd, first ?? '')))
    case 'touch':
      return withResult(createEmptyFile(state, resolvePath(state.cwd, first ?? '')))
    case 'rm': {
      const force = args.includes('-f') || args.includes('-rf') || args.includes('--force')
      const targetArg = args.find((a) => !a.startsWith('-'))
      if (!targetArg) return 'rm: missing operand'
      const parts = resolvePath(state.cwd, targetArg)
      const name = parts[parts.length - 1] ?? targetArg
      if (PROTECTED_PATHS.has(formatPath(parts))) {
        return `rm: cannot remove '${name}': Permission denied (protected directory)`
      }
      const target = getNode(state.root, parts)
      if (!target) return `rm: cannot remove '${targetArg}': No such file or directory`
      if (
        target.type === 'dir' &&
        Object.keys(target.children).length > 0 &&
        !force &&
        !args.includes('-r')
      ) {
        return `rm: cannot remove '${targetArg}': Directory not empty (use rm -r)`
      }
      const result = force ? permanentlyDelete(state, parts) : trashNode(state, parts)
      if (!result.ok) return result.error
      return force ? '' : `(moved '${targetArg}' to Trash)`
    }
    case 'echo':
      return args.join(' ').replace(/^["']|["']$/g, '')
    case 'tree': {
      const target = resolvePath(state.cwd, first ?? '.')
      const node = getNode(state.root, target)
      if (node?.type !== 'dir') return `tree: ${first ?? '.'}: Not a directory`
      return [formatPromptPath(target), ...renderTree(node)].join('\n')
    }
    case 'grep': {
      if (args.length < 2) return 'Usage: grep <pattern> <file>'
      const [pattern, file] = args
      const node = getNode(state.root, resolvePath(state.cwd, file))
      if (node?.type !== 'file') return `grep: ${file}: No such file`
      if (isBinaryFile(node)) return `grep: ${file}: Binary file matches`
      const hits = node.content
        .split('\n')
        .filter((line) => line.toLowerCase().includes(pattern.toLowerCase()))
      return hits.length > 0 ? hits.join('\n') : '(no matches)'
    }
    case 'uname':
      return first === '-a'
        ? 'Linux ubuntu 6.8.0-portfolio #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux'
        : 'Linux'
    case 'date':
      return new Date().toString()
    case 'trash-list':
      return state.trash.length === 0
        ? 'Trash is empty'
        : state.trash.map((t) => `• ${t.name}  (from ${t.originalPath})`).join('\n')
    default:
      return null
  }
}

function withResult(result: VfsResult): string {
  return result.ok ? '' : result.error
}

export function autocompleteInput(state: ShellState, raw: string, extraCmds: string[]): string {
  const parts = raw.split(/\s+/)
  if (parts.length <= 1) {
    const allCmds = [
      'help',
      'pwd',
      'cd',
      'ls',
      'cat',
      'mkdir',
      'touch',
      'rm',
      'echo',
      'tree',
      'grep',
      'uname',
      'date',
      'trash-list',
      ...extraCmds,
    ]
    const match = allCmds.find((c) => c.startsWith(parts[0]))
    return match ? `${match} ` : raw
  }

  const last = parts[parts.length - 1]
  const slashIdx = last.lastIndexOf('/')
  const typedDir = slashIdx >= 0 ? last.slice(0, slashIdx + 1) : ''
  const prefix = slashIdx >= 0 ? last.slice(slashIdx + 1) : last
  const dirParts = slashIdx >= 0 ? resolvePath(state.cwd, typedDir) : state.cwd
  const node = getNode(state.root, dirParts)
  if (node?.type !== 'dir') return raw
  // `cd ..` → `cd ../` so the next Tab completes inside the parent folder.
  if (prefix === '..') {
    parts[parts.length - 1] = `${typedDir}../`
    return parts.join(' ')
  }
  const match = Object.keys(node.children)
    .sort()
    .find((name) => name.startsWith(prefix))
  if (!match) return raw

  const suffix = node.children[match].type === 'dir' ? `${match}/` : match
  parts[parts.length - 1] = `${typedDir}${suffix}`
  return parts.join(' ')
}

// ---------------------------------------------------------------------------
// Singleton store (persisted)
// ---------------------------------------------------------------------------

function isValidNode(value: unknown): value is FsNode {
  if (!value || typeof value !== 'object') return false
  const node = value as Record<string, unknown>
  if (node.type === 'file') return typeof node.content === 'string'
  if (node.type === 'dir') {
    const children = node.children
    return (
      children !== null &&
      typeof children === 'object' &&
      Object.values(children).every(isValidNode)
    )
  }
  return false
}

function sanitizeTrash(value: unknown): TrashEntry[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(
      (entry): entry is TrashEntry =>
        Boolean(entry) &&
        typeof entry.id === 'string' &&
        typeof entry.name === 'string' &&
        typeof entry.originalPath === 'string' &&
        isValidNode(entry.node),
    )
    .map((entry) => ({
      ...entry,
      deletedAt: typeof entry.deletedAt === 'string' ? entry.deletedAt : new Date(0).toISOString(),
    }))
}

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function load(): ShellState {
  const initial = createInitialShell()
  if (!hasStorage()) return initial

  // One-time migration: desktop folders created before the shared VFS existed.
  try {
    const legacy = window.localStorage.getItem(LEGACY_FOLDER_KEY)
    if (legacy) {
      const home = getNode(initial.root, DESKTOP_PARTS)
      if (home?.type === 'dir') {
        for (const folder of JSON.parse(legacy) as Array<{ name?: string }>) {
          const name = (folder.name ?? '').trim()
          if (name && !(name in home.children)) home.children[name] = dir()
        }
      }
      window.localStorage.removeItem(LEGACY_FOLDER_KEY)
    }
  } catch {
    // ignore corrupted legacy data
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return initial
    const parsed = JSON.parse(raw) as Partial<Record<keyof ShellState, unknown>>
    if (!isValidNode(parsed.root)) return initial
    const cwd = Array.isArray(parsed.cwd)
      ? (parsed.cwd as string[]).filter((p) => typeof p === 'string')
      : [...HOME_PARTS]
    const state: ShellState = { root: parsed.root, cwd, trash: sanitizeTrash(parsed.trash) }
    ensureCwdExists(state)
    // Keep the home folder structure intact even if an older save is missing a folder.
    const home = getNode(state.root, HOME_PARTS)
    if (home?.type === 'dir') {
      const initialHome = getNode(initial.root, HOME_PARTS)
      if (initialHome?.type === 'dir') {
        for (const [name, node] of Object.entries(initialHome.children)) {
          if (!(name in home.children)) home.children[name] = node
        }
      }
    }
    return state
  } catch {
    return initial
  }
}

let state: ShellState = load()
const listeners = new Set<() => void>()

function persist() {
  if (!hasStorage()) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // quota exceeded or private mode — the shell still works in memory
  }
}

function emit() {
  persist()
  for (const listener of listeners) listener()
}

export function getShell(): ShellState {
  return state
}

export function subscribeShell(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** React hook: re-renders whenever the filesystem changes. */
export function useShell(): ShellState {
  return useSyncExternalStore(subscribeShell, getShell, getShell)
}

/** Apply a mutation and notify every subscriber. */
export function mutateShell<T>(fn: (snapshot: ShellState) => T): T {
  const result = fn(state)
  commitShell()
  return result
}

/** Persist + notify after the current snapshot was edited in place (e.g. by `runVfsCommand`). */
export function commitShell(): void {
  state = { ...state }
  emit()
}

export function resetShell(): void {
  state = createInitialShell()
  emit()
}
