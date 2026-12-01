import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search } from 'lucide-react'
import type { AppDefinition } from '@/config/apps'
import { useDesktop } from '@/state/desktop-store'

interface AllAppsOverlayProps {
  apps: AppDefinition[]
}

export function AllAppsOverlay({ apps }: AllAppsOverlayProps) {
  const { authMode, allAppsOpen, setAllAppsOpen, openApp } = useDesktop()
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<'all' | 'frequent'>('all')

  const filtered = apps.filter((app) => {
    if (app.adminOnly && authMode !== 'admin') return false
    if (tab === 'frequent' && !app.favourite) return false
    return app.title.toLowerCase().includes(query.trim().toLowerCase())
  })

  return (
    <AnimatePresence>
      {allAppsOpen ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setAllAppsOpen(false)}
          className="fixed inset-0 top-7 z-50 flex flex-col items-center bg-black/70 p-8 pb-24 backdrop-blur-xl select-none"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-3xl flex-1 flex-col items-center"
          >
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type to search..."
                autoFocus
                className="w-full rounded-full border border-white/20 bg-white/10 py-2 pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-ub-orange focus:outline-none"
              />
            </div>

            <div className="mt-10 grid w-full grid-cols-3 gap-6 sm:grid-cols-4 md:grid-cols-5">
              {filtered.map((app, index) => (
                <motion.button
                  key={app.id}
                  type="button"
                  initial={{ opacity: 0, y: 14, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 340,
                    damping: 24,
                    delay: index * 0.025,
                  }}
                  whileHover={{ scale: 1.08, y: -3 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    if (app.externalUrl) {
                      window.open(app.externalUrl, '_blank', 'noopener,noreferrer')
                      setAllAppsOpen(false)
                    } else {
                      openApp(app.id)
                    }
                  }}
                  className="flex flex-col items-center gap-2 rounded-xl p-3 transition-colors hover:bg-white/10 cursor-pointer"
                >
                  <img
                    src={app.icon}
                    alt={app.title}
                    className="size-12 object-contain drop-shadow-md"
                  />
                  <span className="text-center text-xs text-foreground">{app.title}</span>
                </motion.button>
              ))}
            </div>

            <div className="mt-auto flex items-center gap-8 pt-6 text-sm">
              <button
                type="button"
                onClick={() => setTab('frequent')}
                className={`border-b-2 pb-1 transition cursor-pointer ${
                  tab === 'frequent'
                    ? 'border-ub-orange text-white'
                    : 'border-transparent text-white/60'
                }`}
              >
                Frequent
              </button>
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`border-b-2 pb-1 transition cursor-pointer ${
                  tab === 'all' ? 'border-ub-orange text-white' : 'border-transparent text-white/60'
                }`}
              >
                All
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
