import { ExternalLink, FileText, Image as ImageIcon, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  deleteTrashEntry,
  emptyTrash,
  mutateShell,
  restoreFromTrash,
  useShell,
  type FsNode,
  type TrashEntry,
} from '@/lib/vfs'
import { useDesktop } from '@/state/desktop-store'

function entryIcon(node: FsNode) {
  if (node.type === 'dir')
    return (
      <img
        src="/themes/Yaru/system/folder.png"
        alt=""
        className="size-12 object-contain drop-shadow"
      />
    )
  if (node.kind === 'image') return <ImageIcon className="size-11 text-sky-300" />
  if (node.kind === 'link' || node.kind === 'pdf')
    return <ExternalLink className="size-10 text-orange-300" />
  return <FileText className="size-11 text-ub-orange" />
}

/** The Trash is fed by `rm` in the Terminal and "Move to Trash" in Files. */
export function TrashApp() {
  const shell = useShell()
  const { notify } = useDesktop()
  const items = shell.trash

  function empty() {
    mutateShell(emptyTrash)
    notify({
      title: 'Trash emptied',
      body: `${items.length} item${items.length === 1 ? '' : 's'} deleted permanently.`,
      sound: false,
    })
  }

  function restore(entry: TrashEntry) {
    const result = mutateShell((snapshot) => restoreFromTrash(snapshot, entry.id))
    if (result.ok) {
      notify({
        title: 'Restored',
        body: `${entry.name} is back in ${entry.originalPath}.`,
        sound: 'success',
      })
    } else {
      notify({ title: 'Could not restore', body: result.error, sound: 'error' })
    }
  }

  return (
    <div className="flex h-full w-full flex-col bg-ub-cool-grey text-foreground">
      <div className="flex items-center justify-between border-b border-black/50 bg-[#252525] px-4 py-2 text-xs">
        <span className="flex items-center gap-2 font-semibold">
          <img src="/themes/Yaru/status/user-trash-symbolic.svg" alt="" className="size-4 invert" />
          Trash
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-muted-foreground">
            {items.length} item{items.length === 1 ? '' : 's'}
          </span>
        </span>
        <Button size="sm" variant="secondary" disabled={items.length === 0} onClick={empty}>
          <Trash2 className="size-3.5" />
          Empty Trash
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground">
          <img
            src="/themes/Yaru/status/user-trash-symbolic.svg"
            alt="Empty Trash"
            className="size-16 opacity-60 invert"
          />
          <p className="text-sm">Trash is empty</p>
          <p className="max-w-xs px-4 text-center text-[11px]">
            Files you remove in Files or with <code className="font-mono">rm</code> in the Terminal
            land here. Use <code className="font-mono">rm -rf</code> to skip the Trash.
          </p>
        </div>
      ) : (
        <div className="window-scroll grid grid-cols-3 gap-4 overflow-y-auto p-5 sm:grid-cols-4 lg:grid-cols-5">
          {items.map((item) => (
            <div
              key={item.id}
              className="group flex flex-col items-center gap-1.5 rounded-lg p-2 text-center transition-colors hover:bg-white/10"
              title={`Originally ${item.originalPath} · deleted ${new Date(item.deletedAt).toLocaleString()}`}
            >
              {entryIcon(item.node)}
              <span className="w-full truncate text-xs text-foreground/90">{item.name}</span>
              <span className="w-full truncate text-[10px] text-muted-foreground">
                {item.originalPath}
              </span>
              <div className="mt-1 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <button
                  type="button"
                  onClick={() => restore(item)}
                  title="Restore to original location"
                  className="rounded-md bg-white/10 p-1.5 text-foreground hover:bg-emerald-500/25 hover:text-emerald-200 cursor-pointer"
                >
                  <RotateCcw className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => mutateShell((snapshot) => deleteTrashEntry(snapshot, item.id))}
                  title="Delete permanently"
                  className="rounded-md bg-white/10 p-1.5 text-foreground hover:bg-red-500/25 hover:text-red-200 cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
