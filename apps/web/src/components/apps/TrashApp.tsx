import { useState } from 'react'
import { Button } from '@/components/ui/button'

interface TrashItem {
  name: string
  icon: string
}

const INITIAL_TRASH: TrashItem[] = [
  { name: 'old-portfolio-v1.zip', icon: '/themes/filetypes/zip.png' },
  { name: 'unused-script.js', icon: '/themes/filetypes/js.png' },
  { name: 'legacy-notes.php', icon: '/themes/filetypes/php.png' },
  { name: 'drafts', icon: '/themes/Yaru/system/folder.png' },
]

export function TrashApp() {
  const [items, setItems] = useState<TrashItem[]>(INITIAL_TRASH)

  return (
    <div className="flex h-full w-full flex-col bg-ub-cool-grey text-foreground">
      <div className="flex items-center justify-between border-b border-black/50 bg-[#252525] px-4 py-2 text-xs">
        <span className="font-semibold">Trash</span>
        <Button
          size="sm"
          variant="secondary"
          disabled={items.length === 0}
          onClick={() => setItems([])}
        >
          Empty Trash
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground">
          <img
            src="/themes/Yaru/status/user-trash-symbolic.svg"
            alt="Empty Trash"
            className="size-16 opacity-60"
          />
          <p className="text-sm">Trash is empty</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4 p-5 sm:grid-cols-5">
          {items.map((item) => (
            <div
              key={item.name}
              className="flex flex-col items-center gap-1.5 rounded p-2 text-center hover:bg-white/10"
            >
              <img src={item.icon} alt={item.name} className="size-12 object-contain" />
              <span className="break-all text-xs text-foreground/90">{item.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
