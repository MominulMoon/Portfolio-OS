import { useState } from 'react'
import { Search } from 'lucide-react'
import type { AppDefinition } from '@/config/apps'
import { useDesktop } from '@/state/desktop-store'

interface AllAppsOverlayProps {
  apps: AppDefinition[]
}

export function AllAppsOverlay({ apps }: AllAppsOverlayProps) {
  const { allAppsOpen, setAllAppsOpen, openApp } = useDesktop()
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<'all' | 'frequent'>('all')

  if (!allAppsOpen) return null

  const filtered = apps.filter((app) => {
    if (tab === 'frequent' && !app.favourite) return false
    return app.title.toLowerCase().includes(query.trim().toLowerCase())
  })

  return (
    <div
      onClick={() => setAllAppsOpen(false)}
      className="fixed inset-0 top-7 left-14 z-50 flex flex-col items-center bg-black/75 p-8 backdrop-blur-md"
    >
      <div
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
          {filtered.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => {
                if (app.externalUrl) {
                  window.open(app.externalUrl, '_blank', 'noopener,noreferrer')
                  setAllAppsOpen(false)
                } else {
                  openApp(app.id)
                }
              }}
              className="flex flex-col items-center gap-2 rounded-lg p-3 transition hover:bg-white/10 cursor-pointer"
            >
              <img src={app.icon} alt={app.title} className="size-12 object-contain" />
              <span className="text-center text-xs text-foreground">{app.title}</span>
            </button>
          ))}
        </div>

        <div className="mt-auto flex items-center gap-8 pt-6 text-sm">
          <button
            type="button"
            onClick={() => setTab('frequent')}
            className={`border-b-2 pb-1 cursor-pointer ${
              tab === 'frequent' ? 'border-ub-orange text-white' : 'border-transparent text-white/60'
            }`}
          >
            Frequent
          </button>
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`border-b-2 pb-1 cursor-pointer ${
              tab === 'all' ? 'border-ub-orange text-white' : 'border-transparent text-white/60'
            }`}
          >
            All
          </button>
        </div>
      </div>
    </div>
  )
}
