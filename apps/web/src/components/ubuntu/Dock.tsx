import type { AppDefinition } from '@/config/apps'
import { useDesktop } from '@/state/desktop-store'

interface DockProps {
  apps: AppDefinition[]
}

export function Dock({ apps }: DockProps) {
  const { openWindows, focusedWindowId, minimizedWindows, openApp, focusApp, setAllAppsOpen, allAppsOpen } =
    useDesktop()

  const dockApps = apps.filter((app) => app.favourite || openWindows.includes(app.id))

  function handleAppClick(app: AppDefinition) {
    if (app.externalUrl) {
      window.open(app.externalUrl, '_blank', 'noopener,noreferrer')
      return
    }
    if (openWindows.includes(app.id)) {
      if (minimizedWindows[app.id] || focusedWindowId !== app.id) {
        focusApp(app.id)
      }
    } else {
      openApp(app.id)
    }
  }

  return (
    <aside className="fixed top-7 left-0 bottom-0 z-40 flex w-14 flex-col items-center justify-between border-r border-black/50 bg-black/55 py-2 backdrop-blur-md select-none">
      <div className="flex flex-col items-center gap-1.5">
        {dockApps.map((app) => {
          const isOpen = openWindows.includes(app.id)
          const isFocused = focusedWindowId === app.id && !minimizedWindows[app.id]
          return (
            <button
              key={app.id}
              type="button"
              onClick={() => handleAppClick(app)}
              title={app.title}
              className={`group relative flex size-11 items-center justify-center rounded-lg transition cursor-pointer ${
                isFocused ? 'bg-white/15' : 'hover:bg-white/10'
              }`}
            >
              {isOpen ? (
                <span className="absolute left-0.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-ub-orange" />
              ) : null}
              <img src={app.icon} alt={app.title} className="size-8 object-contain" />
              <span className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-md border border-white/20 bg-ub-grey/90 px-2 py-0.5 text-xs text-foreground shadow-lg group-hover:block">
                {app.title}
              </span>
            </button>
          )
        })}
      </div>

      <button
        type="button"
        onClick={() => setAllAppsOpen(!allAppsOpen)}
        title="Show Applications"
        className={`group relative flex size-11 items-center justify-center rounded-lg transition cursor-pointer ${
          allAppsOpen ? 'bg-white/20' : 'hover:bg-white/10'
        }`}
      >
        <img
          src="/themes/Yaru/system/view-app-grid-symbolic.svg"
          alt="Show Applications"
          className="size-7"
        />
        <span className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-md border border-white/20 bg-ub-grey/90 px-2 py-0.5 text-xs text-foreground shadow-lg group-hover:block">
          Show Applications
        </span>
      </button>
    </aside>
  )
}
