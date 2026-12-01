import { useNavigate } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'framer-motion'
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

  return (
    <AnimatePresence>
      {position ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 460, damping: 30 }}
          style={{ left: position.x, top: position.y }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-52 origin-top-left rounded-xl border border-white/15 bg-[#242426]/90 py-1.5 text-xs text-foreground shadow-2xl backdrop-blur-2xl select-none"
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
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
