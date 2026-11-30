import { PROFILE } from '@/config/profile'

export type FsNode =
  | { type: 'file'; content: string }
  | { type: 'dir'; children: Record<string, FsNode> }

export interface ShellState {
  root: FsNode
  cwd: string[]
}

const HOME_PARTS = ['home', PROFILE.username]

export function createInitialShell(): ShellState {
  const projectFiles: Record<string, FsNode> = {}
  for (const proj of PROFILE.projects) {
    projectFiles[`${proj.slug}.md`] = {
      type: 'file',
      content: [
        `# ${proj.title} (${proj.date})`,
        proj.summary,
        `Stack: ${proj.techStack.join(', ')}`,
        proj.repoUrl ? `Repo: ${proj.repoUrl}` : '',
        proj.liveUrl ? `Live: ${proj.liveUrl}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    }
  }

  return {
    cwd: [...HOME_PARTS],
    root: {
      type: 'dir',
      children: {
        home: {
          type: 'dir',
          children: {
            [PROFILE.username]: {
              type: 'dir',
              children: {
                'about.txt': {
                  type: 'file',
                  content: `${PROFILE.fullName} — ${PROFILE.role}\n${PROFILE.bio.join('\n\n')}`,
                },
                'skills.txt': {
                  type: 'file',
                  content: [...PROFILE.languagesAndTools, ...PROFILE.frameworksAndLibraries].join(', '),
                },
                'contact.txt': {
                  type: 'file',
                  content: `Email: ${PROFILE.email}\nPhone: ${PROFILE.phone}\nGitHub: ${PROFILE.githubUrl}`,
                },
                projects: { type: 'dir', children: projectFiles },
                documents: {
                  type: 'dir',
                  children: {
                    'cv.txt': {
                      type: 'file',
                      content: 'Open Files -> Documents -> CV.pdf or About Moon -> Resume to view the full PDF.',
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  }
}

export function resolvePath(cwd: string[], rawPath = ''): string[] {
  if (!rawPath || rawPath === '~') return [...HOME_PARTS]
  const expanded = rawPath.startsWith('~/') ? `/home/${PROFILE.username}/${rawPath.slice(2)}` : rawPath
  const base = expanded.startsWith('/') ? [] : [...cwd]
  for (const part of expanded.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') base.pop()
    else base.push(part)
  }
  return base
}

export function formatPromptPath(cwd: string[]): string {
  const full = '/' + cwd.join('/')
  const home = '/' + HOME_PARTS.join('/')
  if (full === home) return '~'
  if (full.startsWith(home + '/')) return '~' + full.slice(home.length)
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
  if (!parent || parent.type !== 'dir') return null
  return { parent, name }
}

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

export function runVfsCommand(state: ShellState, raw: string): string | null {
  // Handle echo redirection: echo hello > file.txt or >> file.txt
  const redir = raw.match(/^echo\s+(.+?)\s*(>>|>)\s*(\S+)$/)
  if (redir) {
    const text = redir[1].replace(/^["']|["']$/g, '')
    const append = redir[2] === '>>'
    const targetParts = resolvePath(state.cwd, redir[3])
    const loc = getParentAndName(state.root, targetParts)
    if (!loc) return `bash: ${redir[3]}: No such directory`
    const existing = loc.parent.children[loc.name]
    if (existing?.type === 'dir') return `bash: ${redir[3]}: Is a directory`
    const nextContent = append && existing?.type === 'file' ? `${existing.content}\n${text}` : text
    loc.parent.children[loc.name] = { type: 'file', content: nextContent }
    return ''
  }

  const [cmd, ...args] = raw.trim().split(/\s+/)
  const first = args[0]

  switch (cmd) {
    case 'pwd':
      return '/' + state.cwd.join('/')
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
      return node.content
    }
    case 'mkdir': {
      if (!first) return 'mkdir: missing operand'
      const loc = getParentAndName(state.root, resolvePath(state.cwd, first))
      if (!loc) return `mkdir: cannot create directory '${first}': No such parent directory`
      if (loc.parent.children[loc.name]) return `mkdir: cannot create directory '${first}': File exists`
      loc.parent.children[loc.name] = { type: 'dir', children: {} }
      return ''
    }
    case 'touch': {
      if (!first) return 'touch: missing file operand'
      const loc = getParentAndName(state.root, resolvePath(state.cwd, first))
      if (!loc) return `touch: cannot touch '${first}': No such directory`
      if (!loc.parent.children[loc.name]) {
        loc.parent.children[loc.name] = { type: 'file', content: '' }
      }
      return ''
    }
    case 'rm': {
      const recursive = args.includes('-r') || args.includes('-rf')
      const targetArg = args.find((a) => !a.startsWith('-'))
      if (!targetArg) return 'rm: missing operand'
      const loc = getParentAndName(state.root, resolvePath(state.cwd, targetArg))
      if (!loc || !loc.parent.children[loc.name]) return `rm: cannot remove '${targetArg}': No such file`
      if (loc.parent.children[loc.name].type === 'dir' && !recursive) {
        return `rm: cannot remove '${targetArg}': Is a directory (use rm -r)`
      }
      delete loc.parent.children[loc.name]
      return ''
    }
    case 'echo':
      return args.join(' ').replace(/^["']|["']$/g, '')
    case 'tree': {
      const target = resolvePath(state.cwd, first ?? '.')
      const node = getNode(state.root, target)
      if (!node || node.type !== 'dir') return `tree: ${first ?? '.'}: Not a directory`
      return [formatPromptPath(target), ...renderTree(node)].join('\n')
    }
    case 'grep': {
      if (args.length < 2) return 'Usage: grep <pattern> <file>'
      const [pattern, file] = args
      const node = getNode(state.root, resolvePath(state.cwd, file))
      if (!node || node.type !== 'file') return `grep: ${file}: No such file`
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
    default:
      return null
  }
}

export function autocompleteInput(state: ShellState, raw: string, extraCmds: string[]): string {
  const parts = raw.split(/\s+/)
  if (parts.length <= 1) {
    const allCmds = [
      'help', 'pwd', 'cd', 'ls', 'cat', 'mkdir', 'touch', 'rm', 'echo', 'tree', 'grep', 'uname', 'date',
      ...extraCmds,
    ]
    const match = allCmds.find((c) => c.startsWith(parts[0]))
    return match ? `${match} ` : raw
  }

  const last = parts[parts.length - 1]
  const node = getNode(state.root, state.cwd)
  if (!node || node.type !== 'dir') return raw
  const match = Object.keys(node.children).find((name) => name.startsWith(last))
  if (!match) return raw
  parts[parts.length - 1] = node.children[match].type === 'dir' ? `${match}/` : match
  return parts.join(' ')
}
