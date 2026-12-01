import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ExternalLink,
  File as FileIcon,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Home,
  Image as ImageIcon,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PROFILE } from '@/config/profile'
import {
  deleteTrashEntry,
  emptyTrash,
  formatPath,
  formatPromptPath,
  getShell,
  getNode,
  HOME_PARTS,
  makeDirectory,
  mutateShell,
  resolvePath,
  restoreFromTrash,
  trashNode,
  useShell,
  writeTextFile,
  type FsFile,
  type FsNode,
  type TrashEntry,
} from '@/lib/vfs'
import { useDesktop } from '@/state/desktop-store'

type Place = 'files' | 'trash'
type SidebarKey = 'home' | 'desktop' | 'documents' | 'pictures' | 'projects' | 'trash'

const FOLDER_ICON = '/themes/Yaru/system/folder.png'
const GEDIT_ICON = '/themes/Yaru/apps/gedit.png'

const EXT_ICONS: Record<string, string> = {
  js: '/themes/filetypes/js.png',
  php: '/themes/filetypes/php.png',
  zip: '/themes/filetypes/zip.png',
}

function extensionOf(name: string): string {
  const idx = name.lastIndexOf('.')
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : ''
}

function EntryIcon({ name, node }: { name: string; node: FsNode }) {
  if (node.type === 'dir')
    return <img src={FOLDER_ICON} alt="" className="size-12 object-contain drop-shadow" />
  if (node.kind === 'image' && node.src) {
    return (
      <img
        src={node.src}
        alt={name}
        loading="lazy"
        className="size-12 rounded-md border border-white/10 object-cover shadow"
      />
    )
  }
  if (node.kind === 'pdf') return <FileText className="size-11 text-orange-300" />
  if (node.kind === 'link') return <ExternalLink className="size-10 text-sky-300" />
  return (
    <img
      src={EXT_ICONS[extensionOf(name)] ?? GEDIT_ICON}
      alt=""
      className="size-12 object-contain drop-shadow"
    />
  )
}

export function FilesApp() {
  const { lastLaunch, openApp, notify } = useDesktop()
  const shell = useShell()

  const [place, setPlace] = useState<Place>('files')
  const [history, setHistory] = useState<string[][]>([[...HOME_PARTS]])
  const [histIdx, setHistIdx] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ name: string; node: FsFile } | null>(null)
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [error, setError] = useState('')

  const path = history[histIdx] ?? [...HOME_PARTS]
  const dirNode = getNode(shell.root, path)
  const entries =
    dirNode?.type === 'dir'
      ? Object.entries(dirNode.children).sort(([a], [b]) => {
          const aDir = dirNode.children[a].type === 'dir' ? 0 : 1
          const bDir = dirNode.children[b].type === 'dir' ? 0 : 1
          return aDir - bDir || a.localeCompare(b)
        })
      : []

  const sidebarItems: Array<{
    key: SidebarKey
    label: string
    icon: typeof Home
    parts?: string[]
    count?: number
  }> = [
    { key: 'home', label: 'Home', icon: Home, parts: HOME_PARTS },
    { key: 'desktop', label: 'Desktop', icon: HardDrive, parts: [...HOME_PARTS, 'Desktop'] },
    { key: 'documents', label: 'Documents', icon: FileText, parts: [...HOME_PARTS, 'Documents'] },
    { key: 'pictures', label: 'Pictures', icon: ImageIcon, parts: [...HOME_PARTS, 'Pictures'] },
    { key: 'projects', label: 'Projects', icon: Folder, parts: [...HOME_PARTS, 'Projects'] },
    { key: 'trash', label: 'Trash', icon: Trash2, count: shell.trash.length },
  ]

  const activeKey: SidebarKey =
    place === 'trash'
      ? 'trash'
      : (sidebarItems.find((item) => item.parts && formatPath(item.parts) === formatPath(path))
          ?.key ?? 'home')

  function navigate(next: string[], { push = true } = {}) {
    setPlace('files')
    setSelected(null)
    setPreview(null)
    setCreatingFolder(false)
    if (push) {
      const trimmed = history.slice(0, histIdx + 1)
      setHistory([...trimmed, next])
      setHistIdx(trimmed.length)
    }
  }

  function go(delta: number) {
    const next = histIdx + delta
    if (next < 0 || next >= history.length) return
    setPlace('files')
    setPreview(null)
    setSelected(null)
    setHistIdx(next)
  }

  // Open a path handed over by the terminal, a desktop folder or a deep link.
  // Reads the store imperatively so a filesystem change never re-triggers the launch.
  useEffect(() => {
    const launch = lastLaunch
    if (launch?.id !== 'files') return
    const raw = launch.params.path
    if (typeof raw !== 'string' || !raw) return
    const parts = resolvePath(HOME_PARTS, raw)
    const node = getNode(getShell().root, parts)
    if (!node) {
      setError(`"${raw}" does not exist anymore`)
      return
    }
    setPlace('files')
    setSelected(null)
    setCreatingFolder(false)
    if (node.type === 'file') {
      const parent = parts.slice(0, -1)
      setHistory([parent])
      setHistIdx(0)
      setPreview({ name: parts[parts.length - 1] ?? raw, node })
      return
    }
    setHistory([parts])
    setHistIdx(0)
    setPreview(null)
  }, [lastLaunch])

  function openHref(href?: string) {
    if (!href) return
    if (href.startsWith('app://')) {
      openApp(href.slice('app://'.length))
      return
    }
    window.open(href, '_blank', 'noopener,noreferrer')
  }

  function openEntry(name: string, node: FsNode, at: string[] = path) {
    setError('')
    if (node.type === 'dir') {
      navigate([...at, name])
      return
    }
    if (node.kind === 'link' || node.kind === 'pdf') {
      openHref(node.href)
      return
    }
    setPreview({ name, node })
  }

  function moveToTrash(name: string) {
    const result = mutateShell((snapshot) => trashNode(snapshot, [...path, name]))
    setError(result.ok ? '' : result.error)
    if (result.ok) {
      notify({
        title: 'Moved to Trash',
        body: `${name} — restore it from the Trash app.`,
        sound: 'trash',
      })
      if (selected === name) setSelected(null)
      if (preview?.name === name) setPreview(null)
    }
  }

  function restore(entry: TrashEntry) {
    const result = mutateShell((snapshot) => restoreFromTrash(snapshot, entry.id))
    setError(result.ok ? '' : result.error)
    if (result.ok) {
      notify({
        title: 'Restored',
        body: `${entry.name} is back in ${entry.originalPath}.`,
        sound: 'success',
      })
    }
  }

  function deleteForever(id: string) {
    mutateShell((snapshot) => deleteTrashEntry(snapshot, id))
  }

  function submitNewFolder() {
    const name = newFolderName.trim()
    if (!name) {
      setCreatingFolder(false)
      return
    }
    const result = mutateShell((snapshot) => makeDirectory(snapshot, [...path, name]))
    setError(result.ok ? '' : result.error)
    setNewFolderName('')
    setCreatingFolder(false)
  }

  function savePreview(content: string) {
    if (!preview) return
    const result = mutateShell((snapshot) =>
      writeTextFile(snapshot, [...path, preview.name], content),
    )
    setError(result.ok ? '' : result.error)
    if (result.ok) setPreview(null)
  }

  const breadcrumbs = path.slice(1).map((part, idx) => ({ part, parts: path.slice(0, idx + 2) }))

  return (
    <div className="relative flex h-full w-full flex-col sm:flex-row bg-[#1e1e20] text-foreground">
      <aside className="flex shrink-0 flex-row border-b border-white/10 bg-[#252528] p-2 gap-1 sm:h-full sm:w-44 sm:flex-col sm:border-r sm:border-b-0">
        {sidebarItems.map(({ key, label, icon: Icon, parts, count }) => {
          const active = activeKey === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setError('')
                if (key === 'trash') {
                  setPlace('trash')
                  setPreview(null)
                  setSelected(null)
                } else if (parts) {
                  navigate(parts)
                }
              }}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                active ? 'bg-ub-orange text-white' : 'text-foreground/80 hover:bg-white/5'
              }`}
            >
              <Icon className="size-3.5" />
              <span>{label}</span>
              {key === 'trash' && count ? (
                <span
                  className={`ml-auto rounded-full px-1.5 text-[10px] font-semibold ${
                    active ? 'bg-white/20 text-white' : 'bg-ub-orange/25 text-orange-200'
                  }`}
                >
                  {count}
                </span>
              ) : null}
            </button>
          )
        })}
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center gap-1 border-b border-white/10 bg-black/25 px-2 py-1.5">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={histIdx <= 0}
            title="Back"
            className="rounded p-1 hover:bg-white/10 disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <ArrowLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={histIdx >= history.length - 1}
            title="Forward"
            className="rounded p-1 hover:bg-white/10 disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <ArrowRight className="size-4" />
          </button>

          <div className="mx-1 flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto rounded-md bg-black/30 px-2 py-1 font-mono text-[11px] text-muted-foreground window-scroll">
            {place === 'trash' ? (
              <span className="flex items-center gap-1.5 text-foreground">
                <Trash2 className="size-3.5" /> Trash
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate([...HOME_PARTS])}
                  className="shrink-0 rounded px-1 hover:bg-white/10 hover:text-foreground cursor-pointer"
                >
                  <Home className="size-3.5" />
                </button>
                {breadcrumbs.map((crumb) => (
                  <span key={crumb.parts.join('/')} className="flex shrink-0 items-center gap-0.5">
                    <ChevronRight className="size-3 text-white/30" />
                    <button
                      type="button"
                      onClick={() => navigate(crumb.parts)}
                      className="rounded px-1 hover:bg-white/10 hover:text-foreground cursor-pointer"
                    >
                      {crumb.part}
                    </button>
                  </span>
                ))}
              </>
            )}
          </div>

          {place === 'files' ? (
            <button
              type="button"
              onClick={() => setCreatingFolder(true)}
              title="New Folder"
              className="rounded p-1 hover:bg-white/10 cursor-pointer"
            >
              <FolderPlus className="size-4" />
            </button>
          ) : shell.trash.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 gap-1.5 text-[11px]"
              onClick={() => mutateShell(emptyTrash)}
            >
              <Trash2 className="size-3.5" />
              Empty Trash
            </Button>
          ) : null}
        </div>

        {error ? (
          <div className="flex items-center justify-between gap-2 border-b border-red-500/30 bg-red-500/10 px-3 py-1.5 text-[11px] text-red-200">
            <span className="truncate">{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="rounded p-0.5 hover:bg-white/10 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : null}

        {/* Content */}
        <div className="window-scroll relative flex-1 overflow-y-auto p-4">
          {preview ? (
            <FilePreview
              name={preview.name}
              node={preview.node}
              onClose={() => setPreview(null)}
              onSave={savePreview}
            />
          ) : place === 'trash' ? (
            shell.trash.length === 0 ? (
              <EmptyState
                icon={<Trash2 className="size-14 text-white/30" />}
                title="Trash is empty"
                hint="Files removed from Files or with `rm` in the Terminal show up here."
              />
            ) : (
              <ul className="space-y-1">
                {shell.trash.map((entry) => (
                  <li
                    key={entry.id}
                    className="group flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2 text-xs hover:bg-white/[0.07]"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center">
                      <EntryIcon name={entry.name} node={entry.node} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-white">{entry.name}</div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        Originally {entry.originalPath} ·{' '}
                        {new Date(entry.deletedAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => restore(entry)}
                      title="Restore to original location"
                      className="rounded p-1.5 text-muted-foreground hover:bg-white/10 hover:text-emerald-300 cursor-pointer"
                    >
                      <RotateCcw className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteForever(entry.id)}
                      title="Delete permanently"
                      className="rounded p-1.5 text-muted-foreground hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : entries.length === 0 && !creatingFolder ? (
            <EmptyState
              icon={<Folder className="size-14 text-white/30" />}
              title="This folder is empty"
              hint="Create a folder with the button above, or use `touch`/`mkdir` in the Terminal."
            />
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
              {entries.map(([name, node]) => {
                const isSelected = selected === name
                return (
                  // biome-ignore lint/a11y/useSemanticElements: a file tile nests a "move to trash" button, which cannot live inside a <button>
                  <div
                    key={name}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelected(name)}
                    onDoubleClick={() => openEntry(name, node)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') openEntry(name, node)
                      if (e.key === 'Delete') moveToTrash(name)
                    }}
                    title={
                      node.type === 'dir'
                        ? `${name}`
                        : `${name} — double-click to open, Delete to trash`
                    }
                    className={`group relative flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-ub-orange/60 bg-ub-orange/15'
                        : 'border-transparent hover:bg-white/10'
                    }`}
                  >
                    <EntryIcon name={name} node={node} />
                    <span className="line-clamp-2 break-all text-[11px] font-medium text-white">
                      {name}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        moveToTrash(name)
                      }}
                      title="Move to Trash"
                      className="absolute top-1.5 right-1.5 rounded-md bg-black/60 p-1 text-white/70 opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                )
              })}

              {creatingFolder ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    submitNewFolder()
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-ub-orange/60 bg-ub-orange/15 p-3 text-center"
                >
                  <img src={FOLDER_ICON} alt="" className="size-12 object-contain drop-shadow" />
                  <input
                    autoFocus
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onBlur={submitNewFolder}
                    placeholder="Folder name"
                    maxLength={40}
                    className="w-full rounded border border-white/20 bg-black/40 px-1.5 py-0.5 text-center text-[11px] text-white focus:outline-none"
                  />
                </form>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 bg-black/25 px-3 py-1 text-[10px] text-muted-foreground">
          <span>
            {place === 'trash'
              ? `${shell.trash.length} item${shell.trash.length === 1 ? '' : 's'}`
              : `${entries.length} item${entries.length === 1 ? '' : 's'}`}
          </span>
          <span className="font-mono">
            {place === 'trash'
              ? '~/.local/share/Trash'
              : `/home/${PROFILE.username}${formatPromptPath(path).slice(1)}`}
          </span>
        </div>
      </div>
    </div>
  )
}

function EmptyState({ icon, title, hint }: { icon: React.ReactNode; title: string; hint: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 py-10 text-center text-muted-foreground">
      {icon}
      <p className="text-sm text-white/80">{title}</p>
      <p className="max-w-xs text-[11px]">{hint}</p>
    </div>
  )
}

function FilePreview({
  name,
  node,
  onClose,
  onSave,
}: {
  name: string
  node: FsFile
  onClose: () => void
  onSave: (content: string) => void
}) {
  const [draft, setDraft] = useState(node.content)
  const dirty = draft !== node.content

  return (
    <div className="flex h-full w-full flex-col rounded-xl border border-white/10 bg-black/30">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2 text-xs">
        <span className="flex min-w-0 items-center gap-2 font-medium text-white">
          <FileIcon className="size-3.5 shrink-0 text-ub-orange" />
          <span className="truncate">{name}</span>
          {dirty ? <span className="shrink-0 text-[10px] text-amber-300">modified</span> : null}
        </span>
        <div className="flex items-center gap-1">
          {node.kind !== 'image' ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 gap-1.5 text-[11px]"
              disabled={!dirty}
              onClick={() => onSave(draft)}
            >
              <Save className="size-3.5" />
              Save
            </Button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            title="Close preview"
            className="rounded p-1 hover:bg-white/10 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {node.kind === 'image' && node.src ? (
        <div className="window-scroll flex flex-1 items-center justify-center overflow-auto p-4">
          <img
            src={node.src}
            alt={name}
            className="max-h-full max-w-full rounded-lg border border-white/10 object-contain shadow-xl"
          />
        </div>
      ) : (
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          className="window-scroll flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-foreground focus:outline-none"
        />
      )}
    </div>
  )
}
