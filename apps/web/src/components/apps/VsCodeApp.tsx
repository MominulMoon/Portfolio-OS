import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import {
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  FileCode2,
  FilePlus2,
  Files,
  Folder,
  FolderOpen,
  GitBranch,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Star,
  X,
} from 'lucide-react'
import { api } from '@/lib/api'
import { detectLanguage, getTokenClassName, tokenizeLine } from '@/lib/code-highlight'
import {
  createEmptyFile,
  formatPath,
  formatPromptPath,
  getNode,
  HOME_PARTS,
  isBinaryFile,
  mutateShell,
  resolvePath,
  useShell,
  writeTextFile,
  type FsFile,
  type FsNode,
} from '@/lib/vfs'
import { useDesktop } from '@/state/desktop-store'

type ActivityTab = 'explorer' | 'github' | 'search'

interface GithubRepoItem {
  name: string
  description: string
  language: string | null
  stars: number
  defaultBranch: string
  htmlUrl: string
  updatedAt: string
}

interface GithubTreeEntry {
  path: string
  type: 'blob' | 'tree'
  size?: number
}

interface GithubTreeNode {
  name: string
  path: string
  type: 'blob' | 'tree'
  children: GithubTreeNode[]
}

interface EditorTab {
  id: string
  title: string
  source: 'vfs' | 'github'
  vfsParts?: string[]
  githubRepo?: string
  githubBranch?: string
  githubPath?: string
  htmlUrl?: string
  content: string
  savedContent: string
  loading?: boolean
  error?: string
  binary?: boolean
  vfsNode?: FsFile
}

function buildGithubTree(entries: GithubTreeEntry[]): GithubTreeNode[] {
  const root: GithubTreeNode[] = []
  const dirMap = new Map<string, GithubTreeNode>()

  const ensureDir = (dirPath: string): GithubTreeNode => {
    const existing = dirMap.get(dirPath)
    if (existing) return existing
    const segments = dirPath.split('/')
    const name = segments[segments.length - 1]
    const node: GithubTreeNode = { name, path: dirPath, type: 'tree', children: [] }
    dirMap.set(dirPath, node)
    if (segments.length === 1) {
      root.push(node)
    } else {
      const parent = ensureDir(segments.slice(0, -1).join('/'))
      parent.children.push(node)
    }
    return node
  }

  for (const entry of entries) {
    if (entry.type === 'tree') {
      ensureDir(entry.path)
    }
  }

  for (const entry of entries) {
    if (entry.type !== 'blob') continue
    const segments = entry.path.split('/')
    const name = segments[segments.length - 1]
    const leaf: GithubTreeNode = { name, path: entry.path, type: 'blob', children: [] }
    if (segments.length === 1) {
      root.push(leaf)
    } else {
      const parent = ensureDir(segments.slice(0, -1).join('/'))
      parent.children.push(leaf)
    }
  }

  const sortNodes = (nodes: GithubTreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'tree' ? -1 : 1
      return a.name.localeCompare(b.name)
    })
    for (const node of nodes) {
      if (node.children.length > 0) sortNodes(node.children)
    }
  }
  sortNodes(root)
  return root
}

function collectVfsTextFiles(
  node: FsNode,
  parts: string[],
  out: Array<{ parts: string[]; name: string; content: string }>,
) {
  if (node.type === 'file') {
    if (!isBinaryFile(node) && node.kind !== 'link') {
      out.push({ parts, name: parts[parts.length - 1] ?? '', content: node.content })
    }
    return
  }
  for (const [name, child] of Object.entries(node.children)) {
    collectVfsTextFiles(child, [...parts, name], out)
  }
}

function HighlightedCodeView({ content, filename }: { content: string; filename: string }) {
  const language = detectLanguage(filename)
  const lines = useMemo(() => content.split('\n'), [content])

  return (
    <div className="window-scroll flex-1 overflow-auto bg-[#1e1e1e] font-mono text-xs leading-5">
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((line, idx) => {
            const tokens = tokenizeLine(line, language)
            return (
              <tr key={idx} className="hover:bg-white/[0.03]">
                <td className="w-12 select-none border-r border-white/5 pr-3 pl-3 text-right align-top text-[#858585]">
                  {idx + 1}
                </td>
                <td className="whitespace-pre pl-4 pr-6 align-top">
                  {tokens.length === 0
                    ? '\u00A0'
                    : tokens.map((tok, tIdx) => (
                        <span key={tIdx} className={getTokenClassName(tok.kind)}>
                          {tok.text}
                        </span>
                      ))}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function VsCodeApp() {
  const { lastLaunch, notify, openApp } = useDesktop()
  const shell = useShell()

  const [activity, setActivity] = useState<ActivityTab>('explorer')
  const [expandedVfs, setExpandedVfs] = useState<Record<string, boolean>>(() => ({
    [formatPath(HOME_PARTS)]: true,
    [formatPath([...HOME_PARTS, 'Projects'])]: true,
    [formatPath([...HOME_PARTS, 'Desktop'])]: true,
  }))
  const [tabs, setTabs] = useState<EditorTab[]>(() => {
    const readmeParts = [...HOME_PARTS, 'README.md']
    const node = getNode(shell.root, readmeParts)
    if (node?.type === 'file') {
      return [
        {
          id: `vfs:${formatPath(readmeParts)}`,
          title: 'README.md',
          source: 'vfs',
          vfsParts: readmeParts,
          content: node.content,
          savedContent: node.content,
          vfsNode: node,
        },
      ]
    }
    return []
  })
  const [activeTabId, setActiveTabId] = useState<string | null>(() => (tabs[0] ? tabs[0].id : null))
  const [previewHighlight, setPreviewHighlight] = useState(false)
  const [creatingFile, setCreatingFile] = useState(false)
  const [newFileName, setNewFileName] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  // GitHub browser state
  const [repos, setRepos] = useState<GithubRepoItem[]>([])
  const [githubHandle, setGithubHandle] = useState('')
  const [loadingRepos, setLoadingRepos] = useState(false)
  const [repoError, setRepoError] = useState('')
  const [selectedRepo, setSelectedRepo] = useState<GithubRepoItem | null>(null)
  const [repoEntries, setRepoEntries] = useState<GithubTreeEntry[]>([])
  const [loadingTree, setLoadingTree] = useState(false)
  const [expandedGh, setExpandedGh] = useState<Record<string, boolean>>({})

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? null

  const openVfsFile = useCallback(
    (parts: string[]) => {
      const node = getNode(shell.root, parts)
      if (node?.type !== 'file') return
      const id = `vfs:${formatPath(parts)}`
      const title = parts[parts.length - 1] ?? 'file'
      setTabs((prev) => {
        if (prev.some((t) => t.id === id)) return prev
        return [
          ...prev,
          {
            id,
            title,
            source: 'vfs',
            vfsParts: parts,
            content: node.content,
            savedContent: node.content,
            binary: isBinaryFile(node),
            vfsNode: node,
          },
        ]
      })
      setActiveTabId(id)
    },
    [shell.root],
  )

  // Support launching VS Code with `{ path: '/home/moon/...' }`
  useEffect(() => {
    if (lastLaunch?.id !== 'vscode') return
    const rawPath = lastLaunch.params.path
    if (typeof rawPath === 'string' && rawPath) {
      openVfsFile(resolvePath(HOME_PARTS, rawPath))
    }
  }, [lastLaunch, openVfsFile])

  const loadRepos = useCallback(async () => {
    setLoadingRepos(true)
    setRepoError('')
    try {
      const res = await api.api.github.repos.$get()
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setRepoError(body?.error ?? 'Could not load GitHub repositories.')
        return
      }
      const data = await res.json()
      setGithubHandle(data.handle)
      setRepos(data.repos)
    } catch {
      setRepoError('Could not reach the Hono API server.')
    } finally {
      setLoadingRepos(false)
    }
  }, [])

  useEffect(() => {
    if (activity === 'github' && repos.length === 0 && !loadingRepos && !repoError) {
      void loadRepos()
    }
  }, [activity, repos.length, loadingRepos, repoError, loadRepos])

  async function selectRepo(repo: GithubRepoItem) {
    setSelectedRepo(repo)
    setRepoEntries([])
    setExpandedGh({})
    setLoadingTree(true)
    setRepoError('')
    try {
      const res = await api.api.github.tree.$get({
        query: { repo: repo.name, branch: repo.defaultBranch },
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setRepoError(body?.error ?? 'Could not load repository files.')
        return
      }
      const data = await res.json()
      setRepoEntries(data.entries)
    } catch {
      setRepoError('Could not reach the Hono API server.')
    } finally {
      setLoadingTree(false)
    }
  }

  async function openGithubFile(repo: GithubRepoItem, filePath: string) {
    const id = `gh:${repo.name}@${repo.defaultBranch}:${filePath}`
    const title = filePath.split('/').pop() ?? filePath
    const existing = tabs.find((t) => t.id === id)
    if (existing) {
      setActiveTabId(id)
      return
    }

    setTabs((prev) => [
      ...prev,
      {
        id,
        title,
        source: 'github',
        githubRepo: repo.name,
        githubBranch: repo.defaultBranch,
        githubPath: filePath,
        content: '',
        savedContent: '',
        loading: true,
      },
    ])
    setActiveTabId(id)

    try {
      const res = await api.api.github.file.$get({
        query: { repo: repo.name, path: filePath, branch: repo.defaultBranch },
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setTabs((prev) =>
          prev.map((t) =>
            t.id === id
              ? { ...t, loading: false, error: body?.error ?? 'Could not load file.' }
              : t,
          ),
        )
        return
      }
      const data = await res.json()
      setTabs((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                loading: false,
                content: data.content,
                savedContent: data.content,
                htmlUrl: data.htmlUrl,
                binary: data.binary,
              }
            : t,
        ),
      )
    } catch {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, loading: false, error: 'Failed to reach API server.' } : t,
        ),
      )
    }
  }

  function closeTab(id: string) {
    setTabs((prev) => {
      const idx = prev.findIndex((t) => t.id === id)
      const next = prev.filter((t) => t.id !== id)
      if (activeTabId === id) {
        const fallback = next[Math.min(idx, next.length - 1)] ?? null
        setActiveTabId(fallback?.id ?? null)
      }
      return next
    })
  }

  function updateActiveContent(nextContent: string) {
    if (activeTab?.source !== 'vfs') return
    setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, content: nextContent } : t)))
  }

  function saveActiveTab() {
    if (activeTab?.source !== 'vfs' || !activeTab.vfsParts) return
    const result = mutateShell((s) => writeTextFile(s, activeTab.vfsParts!, activeTab.content))
    if (!result.ok) {
      notify({ title: 'Could not save file', body: result.error, sound: 'error' })
      return
    }
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, savedContent: t.content } : t)),
    )
    notify({
      title: 'Saved to desktop filesystem',
      body: formatPromptPath(activeTab.vfsParts),
      icon: '/themes/Yaru/apps/vscode.png',
      sound: 'success',
    })
  }

  function handleEditorKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      saveActiveTab()
      return
    }
    if (event.key === 'Tab') {
      event.preventDefault()
      const el = event.currentTarget
      const start = el.selectionStart
      const end = el.selectionEnd
      const next = `${el.value.slice(0, start)}  ${el.value.slice(end)}`
      updateActiveContent(next)
      window.requestAnimationFrame(() => {
        el.selectionStart = start + 2
        el.selectionEnd = start + 2
      })
    }
  }

  function handleCreateVfsFile(event: FormEvent) {
    event.preventDefault()
    const trimmed = newFileName.trim().replace(/^\/+/, '')
    if (!trimmed) return
    const parts = resolvePath(HOME_PARTS, trimmed)
    const res = mutateShell((s) => createEmptyFile(s, parts))
    if (!res.ok) {
      notify({ title: 'Could not create file', body: res.error, sound: 'error' })
      return
    }
    setNewFileName('')
    setCreatingFile(false)
    setExpandedVfs((prev) => ({ ...prev, [formatPath(parts.slice(0, -1))]: true }))
    openVfsFile(parts)
  }

  async function copyContent() {
    if (!activeTab) return
    try {
      await navigator.clipboard.writeText(activeTab.content)
      notify({ title: 'Copied to clipboard', body: activeTab.title, sound: 'success' })
    } catch {
      notify({ title: 'Copy failed', sound: 'error' })
    }
  }

  const githubTree = useMemo(() => buildGithubTree(repoEntries), [repoEntries])

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    const home = getNode(shell.root, HOME_PARTS)
    if (!home) return []
    const all: Array<{ parts: string[]; name: string; content: string }> = []
    collectVfsTextFiles(home, HOME_PARTS, all)
    return all
      .map((item) => {
        const nameHit = item.name.toLowerCase().includes(q)
        const lines = item.content.split('\n')
        const lineIdx = lines.findIndex((l) => l.toLowerCase().includes(q))
        if (!nameHit && lineIdx === -1) return null
        return {
          parts: item.parts,
          name: item.name,
          lineNumber: lineIdx >= 0 ? lineIdx + 1 : 1,
          snippet: lineIdx >= 0 ? lines[lineIdx].trim().slice(0, 90) : formatPromptPath(item.parts),
        }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
  }, [searchQuery, shell.root])

  function renderVfsTree(node: FsNode, parts: string[], depth = 0) {
    if (node.type !== 'dir') return null
    const entries = Object.entries(node.children).sort(([aName, aNode], [bName, bNode]) => {
      if (aNode.type !== bNode.type) return aNode.type === 'dir' ? -1 : 1
      return aName.localeCompare(bName)
    })

    return entries.map(([name, child]) => {
      const childParts = [...parts, name]
      const full = formatPath(childParts)
      if (child.type === 'dir') {
        const open = Boolean(expandedVfs[full])
        return (
          <div key={full}>
            <button
              type="button"
              onClick={() => setExpandedVfs((prev) => ({ ...prev, [full]: !open }))}
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              className="flex w-full items-center gap-1.5 py-1 pr-2 text-left text-xs text-[#cccccc] hover:bg-white/5 cursor-pointer"
            >
              {open ? (
                <ChevronDown className="size-3.5 shrink-0 text-[#999]" />
              ) : (
                <ChevronRight className="size-3.5 shrink-0 text-[#999]" />
              )}
              {open ? (
                <FolderOpen className="size-3.5 shrink-0 text-amber-400" />
              ) : (
                <Folder className="size-3.5 shrink-0 text-amber-400" />
              )}
              <span className="truncate">{name}</span>
            </button>
            {open ? renderVfsTree(child, childParts, depth + 1) : null}
          </div>
        )
      }

      const tabId = `vfs:${full}`
      const isSelected = activeTabId === tabId
      return (
        <button
          key={full}
          type="button"
          onClick={() => openVfsFile(childParts)}
          style={{ paddingLeft: `${22 + depth * 12}px` }}
          className={`flex w-full items-center gap-1.5 py-1 pr-2 text-left text-xs cursor-pointer ${
            isSelected ? 'bg-[#094771] text-white' : 'text-[#cccccc] hover:bg-white/5'
          }`}
        >
          <FileCode2 className="size-3.5 shrink-0 text-sky-400" />
          <span className="truncate">{name}</span>
        </button>
      )
    })
  }

  function renderGithubTree(nodes: GithubTreeNode[], depth = 0) {
    return nodes.map((node) => {
      if (node.type === 'tree') {
        const open = Boolean(expandedGh[node.path])
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() => setExpandedGh((prev) => ({ ...prev, [node.path]: !open }))}
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              className="flex w-full items-center gap-1.5 py-1 pr-2 text-left text-xs text-[#cccccc] hover:bg-white/5 cursor-pointer"
            >
              {open ? (
                <ChevronDown className="size-3.5 shrink-0 text-[#999]" />
              ) : (
                <ChevronRight className="size-3.5 shrink-0 text-[#999]" />
              )}
              {open ? (
                <FolderOpen className="size-3.5 shrink-0 text-sky-400" />
              ) : (
                <Folder className="size-3.5 shrink-0 text-sky-400" />
              )}
              <span className="truncate">{node.name}</span>
            </button>
            {open ? renderGithubTree(node.children, depth + 1) : null}
          </div>
        )
      }

      const tabId = selectedRepo
        ? `gh:${selectedRepo.name}@${selectedRepo.defaultBranch}:${node.path}`
        : ''
      const isSelected = activeTabId === tabId
      return (
        <button
          key={node.path}
          type="button"
          onClick={() => selectedRepo && void openGithubFile(selectedRepo, node.path)}
          style={{ paddingLeft: `${22 + depth * 12}px` }}
          className={`flex w-full items-center gap-1.5 py-1 pr-2 text-left text-xs cursor-pointer ${
            isSelected ? 'bg-[#094771] text-white' : 'text-[#cccccc] hover:bg-white/5'
          }`}
        >
          <FileCode2 className="size-3.5 shrink-0 text-emerald-400" />
          <span className="truncate">{node.name}</span>
        </button>
      )
    })
  }

  const homeNode = getNode(shell.root, HOME_PARTS)
  const isDirty = Boolean(
    activeTab && activeTab.source === 'vfs' && activeTab.content !== activeTab.savedContent,
  )
  const activeLanguage = activeTab ? detectLanguage(activeTab.title) : 'Plain Text'
  const activeLineCount = activeTab ? activeTab.content.split('\n').length : 0

  return (
    <div className="flex h-full w-full flex-col bg-[#1e1e1e] text-[#d4d4d4]">
      <div className="flex min-h-0 flex-1">
        {/* Activity bar */}
        <aside className="flex w-11 shrink-0 flex-col items-center border-r border-white/10 bg-[#333333] py-2 gap-1">
          <button
            type="button"
            title="Desktop Files (Shared VFS)"
            onClick={() => setActivity('explorer')}
            className={`relative flex size-9 items-center justify-center rounded transition cursor-pointer ${
              activity === 'explorer' ? 'text-white' : 'text-[#858585] hover:text-white'
            }`}
          >
            {activity === 'explorer' ? (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-white" />
            ) : null}
            <Files className="size-5" />
          </button>

          <button
            type="button"
            title="GitHub Repositories"
            onClick={() => setActivity('github')}
            className={`relative flex size-9 items-center justify-center rounded transition cursor-pointer ${
              activity === 'github' ? 'text-white' : 'text-[#858585] hover:text-white'
            }`}
          >
            {activity === 'github' ? (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-white" />
            ) : null}
            <GitBranch className="size-5" />
          </button>

          <button
            type="button"
            title="Search Desktop Files"
            onClick={() => setActivity('search')}
            className={`relative flex size-9 items-center justify-center rounded transition cursor-pointer ${
              activity === 'search' ? 'text-white' : 'text-[#858585] hover:text-white'
            }`}
          >
            {activity === 'search' ? (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-white" />
            ) : null}
            <Search className="size-5" />
          </button>
        </aside>

        {/* Sidebar */}
        <aside className="hidden w-56 shrink-0 flex-col border-r border-white/10 bg-[#252526] sm:flex md:w-64">
          {activity === 'explorer' ? (
            <>
              <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#bbbbbb]">
                <span>Desktop VFS (~)</span>
                <button
                  type="button"
                  title="New File in ~"
                  onClick={() => setCreatingFile((prev) => !prev)}
                  className="rounded p-0.5 text-[#cccccc] hover:bg-white/10 cursor-pointer"
                >
                  <FilePlus2 className="size-3.5" />
                </button>
              </div>
              {creatingFile ? (
                <form
                  onSubmit={handleCreateVfsFile}
                  className="border-b border-white/10 bg-black/20 p-2"
                >
                  <input
                    type="text"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    placeholder="e.g. notes.md or Desktop/app.ts"
                    autoFocus
                    className="w-full rounded border border-[#007acc] bg-[#1e1e1e] px-2 py-1 text-xs text-white placeholder:text-[#777] focus:outline-none"
                  />
                </form>
              ) : null}
              <div className="window-scroll flex-1 overflow-y-auto py-1">
                {homeNode ? renderVfsTree(homeNode, HOME_PARTS) : null}
              </div>
            </>
          ) : activity === 'github' ? (
            <>
              <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#bbbbbb]">
                <span className="truncate">
                  {selectedRepo ? selectedRepo.name : `GitHub @${githubHandle || '...'}`}
                </span>
                <div className="flex items-center gap-1">
                  {selectedRepo ? (
                    <button
                      type="button"
                      onClick={() => setSelectedRepo(null)}
                      className="rounded px-1.5 py-0.5 text-[10px] normal-case text-sky-300 hover:bg-white/10 cursor-pointer"
                    >
                      Repos
                    </button>
                  ) : (
                    <button
                      type="button"
                      title="Refresh repositories"
                      onClick={() => void loadRepos()}
                      className="rounded p-0.5 text-[#cccccc] hover:bg-white/10 cursor-pointer"
                    >
                      <RefreshCw className={`size-3.5 ${loadingRepos ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                </div>
              </div>

              <div className="window-scroll flex-1 overflow-y-auto py-1">
                {repoError ? (
                  <p className="p-3 text-xs text-red-300">{repoError}</p>
                ) : !selectedRepo ? (
                  loadingRepos ? (
                    <p className="p-3 text-xs text-[#858585]">Loading repositories...</p>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {repos.map((repo) => (
                        <button
                          key={repo.name}
                          type="button"
                          onClick={() => void selectRepo(repo)}
                          className="w-full px-3 py-2 text-left transition hover:bg-white/5 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-medium text-white">
                              {repo.name}
                            </span>
                            {repo.stars > 0 ? (
                              <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] text-amber-300">
                                <Star className="size-2.5" />
                                {repo.stars}
                              </span>
                            ) : null}
                          </div>
                          {repo.description ? (
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#999]">
                              {repo.description}
                            </p>
                          ) : null}
                          {repo.language ? (
                            <span className="mt-1 inline-block text-[10px] text-sky-400">
                              {repo.language}
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )
                ) : loadingTree ? (
                  <p className="p-3 text-xs text-[#858585]">Loading file tree...</p>
                ) : (
                  renderGithubTree(githubTree)
                )}
              </div>
            </>
          ) : (
            <>
              <div className="border-b border-white/10 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#bbbbbb]">
                Search (~)
              </div>
              <div className="border-b border-white/10 p-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search filenames & text..."
                  className="w-full rounded border border-white/15 bg-[#1e1e1e] px-2.5 py-1.5 text-xs text-white placeholder:text-[#777] focus:border-[#007acc] focus:outline-none"
                />
              </div>
              <div className="window-scroll flex-1 overflow-y-auto py-1">
                {searchQuery.trim() === '' ? (
                  <p className="p-3 text-xs text-[#858585]">
                    Type to search across files created in Terminal, Files, or VS Code.
                  </p>
                ) : searchResults.length === 0 ? (
                  <p className="p-3 text-xs text-[#858585]">No matches found.</p>
                ) : (
                  searchResults.map((hit) => (
                    <button
                      key={formatPath(hit.parts)}
                      type="button"
                      onClick={() => openVfsFile(hit.parts)}
                      className="w-full border-b border-white/5 px-3 py-2 text-left hover:bg-white/5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-white">
                        <span className="truncate font-medium">{hit.name}</span>
                        <span className="font-mono text-[10px] text-[#858585]">
                          :{hit.lineNumber}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-[#999]">
                        {hit.snippet}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </>
          )}
        </aside>

        {/* Editor area */}
        <div className="flex min-w-0 flex-1 flex-col bg-[#1e1e1e]">
          {/* Tabs bar */}
          <div className="flex h-9 shrink-0 items-center justify-between border-b border-white/10 bg-[#252526]">
            <div className="window-scroll flex h-full flex-1 items-center overflow-x-auto">
              {tabs.map((tab) => {
                const active = tab.id === activeTabId
                const dirty = tab.source === 'vfs' && tab.content !== tab.savedContent
                return (
                  <div
                    key={tab.id}
                    className={`group flex h-full shrink-0 items-center gap-2 border-r border-white/10 px-3 text-xs ${
                      active
                        ? 'border-t-2 border-t-[#007acc] bg-[#1e1e1e] text-white'
                        : 'bg-[#2d2d2d] text-[#969696] hover:text-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveTabId(tab.id)}
                      className="flex items-center gap-1.5 cursor-pointer"
                    >
                      {tab.source === 'github' ? (
                        <GitBranch className="size-3 text-emerald-400" />
                      ) : (
                        <FileCode2 className="size-3 text-sky-400" />
                      )}
                      <span className="max-w-[140px] truncate">{tab.title}</span>
                      {dirty ? <span className="size-1.5 rounded-full bg-amber-400" /> : null}
                    </button>
                    <button
                      type="button"
                      aria-label={`Close ${tab.title}`}
                      onClick={() => closeTab(tab.id)}
                      className="rounded p-0.5 opacity-60 hover:bg-white/15 hover:opacity-100 cursor-pointer"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                )
              })}
            </div>

            {activeTab && !activeTab.loading && !activeTab.error && !activeTab.binary ? (
              <div className="flex shrink-0 items-center gap-1 px-2">
                {activeTab.source === 'vfs' && activeTab.vfsNode?.kind !== 'link' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewHighlight((prev) => !prev)}
                      title={previewHighlight ? 'Switch to Edit mode' : 'Preview syntax highlight'}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[#cccccc] hover:bg-white/10 cursor-pointer"
                    >
                      {previewHighlight ? (
                        <>
                          <Pencil className="size-3" />
                          <span>Edit</span>
                        </>
                      ) : (
                        <>
                          <Eye className="size-3" />
                          <span>Highlight</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={saveActiveTab}
                      disabled={!isDirty}
                      title="Save to desktop filesystem (Ctrl+S)"
                      className="inline-flex items-center gap-1 rounded bg-[#0e639c] px-2 py-1 text-[11px] font-medium text-white transition hover:bg-[#1177bb] disabled:opacity-40 cursor-pointer"
                    >
                      <Save className="size-3" />
                      <span>Save</span>
                    </button>
                  </>
                ) : null}

                <button
                  type="button"
                  onClick={() => void copyContent()}
                  title="Copy file contents"
                  className="rounded p-1 text-[#cccccc] hover:bg-white/10 cursor-pointer"
                >
                  <Copy className="size-3.5" />
                </button>

                {activeTab.htmlUrl ? (
                  <a
                    href={activeTab.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    title="Open on GitHub"
                    className="rounded p-1 text-[#cccccc] hover:bg-white/10"
                  >
                    <ExternalLink className="size-3.5" />
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Editor body */}
          {!activeTab ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[#858585]">
              <FileCode2 className="size-10 opacity-40" />
              <p className="text-sm font-medium text-[#cccccc]">Visual Studio Code</p>
              <p className="max-w-sm">
                Open a file from your shared Desktop filesystem (synced with Terminal &amp; Files)
                or switch to the GitHub tab to browse source code from Moon&apos;s live
                repositories.
              </p>
            </div>
          ) : activeTab.loading ? (
            <div className="flex flex-1 items-center justify-center text-xs text-[#858585]">
              Loading {activeTab.title} from GitHub...
            </div>
          ) : activeTab.error ? (
            <div className="flex flex-1 items-center justify-center p-6 text-xs text-red-300">
              {activeTab.error}
            </div>
          ) : activeTab.vfsNode?.kind === 'image' && activeTab.vfsNode.src ? (
            <div className="flex flex-1 items-center justify-center bg-[#181818] p-6">
              <img
                src={activeTab.vfsNode.src}
                alt={activeTab.title}
                className="max-h-full max-w-full rounded-lg border border-white/10 object-contain shadow-xl"
              />
            </div>
          ) : activeTab.vfsNode?.kind === 'pdf' || activeTab.vfsNode?.kind === 'link' ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-xs">
              <p className="text-sm font-medium text-white">{activeTab.title}</p>
              {activeTab.vfsNode.href?.startsWith('app://') ? (
                <button
                  type="button"
                  onClick={() => openApp(activeTab.vfsNode!.href!.slice('app://'.length))}
                  className="rounded-lg bg-[#0e639c] px-3 py-1.5 text-white hover:bg-[#1177bb] cursor-pointer"
                >
                  Open inside Desktop
                </button>
              ) : activeTab.vfsNode.href ? (
                <a
                  href={activeTab.vfsNode.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e639c] px-3 py-1.5 text-white hover:bg-[#1177bb]"
                >
                  <ExternalLink className="size-3.5" />
                  Open External Link
                </a>
              ) : null}
            </div>
          ) : activeTab.binary ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-xs text-[#858585]">
              <p>Binary file cannot be displayed in the text editor.</p>
              {activeTab.htmlUrl ? (
                <a
                  href={activeTab.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 hover:underline"
                >
                  View on GitHub
                </a>
              ) : null}
            </div>
          ) : activeTab.source === 'github' || previewHighlight ? (
            <HighlightedCodeView content={activeTab.content} filename={activeTab.title} />
          ) : (
            <div className="flex min-h-0 flex-1 bg-[#1e1e1e] font-mono text-xs leading-5">
              <div
                aria-hidden="true"
                className="w-12 shrink-0 select-none overflow-hidden border-r border-white/5 bg-[#1e1e1e] py-3 pr-3 text-right text-[#858585]"
              >
                {Array.from({ length: Math.max(1, activeLineCount) }).map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>
              <textarea
                value={activeTab.content}
                onChange={(e) => updateActiveContent(e.target.value)}
                onKeyDown={handleEditorKeyDown}
                spellCheck={false}
                className="window-scroll h-full flex-1 resize-none bg-[#1e1e1e] p-3 font-mono text-xs leading-5 text-[#d4d4d4] focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* VS Code status bar */}
      <footer className="flex h-6 shrink-0 items-center justify-between bg-[#007acc] px-3 text-[11px] text-white select-none">
        <div className="flex items-center gap-3 truncate">
          <span className="inline-flex items-center gap-1 font-medium">
            <GitBranch className="size-3" />
            {activeTab?.source === 'github'
              ? `${activeTab.githubRepo}@${activeTab.githubBranch}`
              : 'vfs://home'}
          </span>
          {activeTab ? (
            <span className="truncate opacity-85">
              {activeTab.source === 'github'
                ? activeTab.githubPath
                : activeTab.vfsParts
                  ? formatPromptPath(activeTab.vfsParts)
                  : ''}
            </span>
          ) : null}
          {isDirty ? <span className="font-semibold text-amber-200">Unsaved (Ctrl+S)</span> : null}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span>{activeLineCount} lines</span>
          <span className="hidden sm:inline">UTF-8</span>
          <span>{activeLanguage}</span>
        </div>
      </footer>
    </div>
  )
}
