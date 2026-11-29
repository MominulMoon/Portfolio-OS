import { useNavigate } from '@tanstack/react-router'
import { useDesktop } from '@/state/desktop-store'

interface DesktopContextMenuProps {
  position: { x: number; y: number } | null
  onClose: () => void
  onRequestNewFolder: () => void
}

export function DesktopContextMenu({
  position,
  onClose,
  onRequestNewFolder,
}: DesktopContextMenuProps) {
  const { openApp } = useDesktop()
  const navigate = useNavigate()

  if (!position) return null

  return (
    <div
      style={{ left: position.x, top: position.y }}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-50 w-52 rounded-md border border-white/15 bg-[#2b2b2b] py-1.5 text-xs text-foreground shadow-2xl"
    >
      <button
        type="button"
        onClick={() => {
          onClose()
          onRequestNewFolder()
        }}
        className="block w-full px-3.5 py-1.5 text-left hover:bg-white/10 cursor-pointer"
      >
        New Folder
      </button>
      <div className="my-1 border-t border-white/10" />
      <button
        type="button"
        onClick={() => {
          onClose()
          openApp('settings')
        }}
        className="block w-full px-3.5 py-1.5 text-left hover:bg-white/10 cursor-pointer"
      >
        Change Background...
      </button>
      <button
        type="button"
        onClick={() => {
          onClose()
          openApp('terminal')
        }}
        className="block w-full px-3.5 py-1.5 text-left hover:bg-white/10 cursor-pointer"
      >
        Open in Terminal
      </button>
      <div className="my-1 border-t border-white/10" />
      <button
        type="button"
        onClick={() => {
          onClose()
          navigate({ to: '/lock' })
        }}
        className="block w-full px-3.5 py-1.5 text-left hover:bg-white/10 cursor-pointer"
      >
        Lock Screen
      </button>
    </div>
  )
}
