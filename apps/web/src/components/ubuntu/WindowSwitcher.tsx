import { AnimatePresence, motion } from 'framer-motion'
import type { AppDefinition } from '@/config/apps'

interface WindowSwitcherProps {
  open: boolean
  apps: AppDefinition[]
  selectedIndex: number
  onSelect: (id: string) => void
}

export function WindowSwitcher({ open, apps, selectedIndex, onSelect }: WindowSwitcherProps) {
  return (
    <AnimatePresence>
      {open && apps.length > 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 backdrop-blur-sm select-none"
        >
          <div className="flex max-w-[90vw] items-center gap-3 overflow-x-auto rounded-2xl border border-white/20 bg-[#1e1e22]/90 p-4 shadow-2xl backdrop-blur-2xl">
            {apps.map((app, index) => {
              const selected = index === selectedIndex
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onSelect(app.id)}
                  className={`flex w-24 shrink-0 flex-col items-center gap-2 rounded-xl border p-3 transition cursor-pointer ${
                    selected
                      ? 'border-ub-orange bg-ub-orange/20 shadow-lg'
                      : 'border-transparent hover:bg-white/10'
                  }`}
                >
                  <img src={app.icon} alt={app.title} className="size-11 object-contain" />
                  <span className="w-full truncate text-center text-xs font-medium text-white">
                    {app.title}
                  </span>
                </button>
              )
            })}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
