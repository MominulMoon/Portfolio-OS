import { Suspense, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, FileText, Lock, LogOut, ShieldCheck } from 'lucide-react'
import type { AppDefinition } from '@/config/apps'
import { useDesktop } from '@/state/desktop-store'

interface MobileShellProps {
  apps: AppDefinition[]
  wallpaperSrc: string
}

const PINNED_IDS = ['about', 'moon-gpt', 'motion', 'stats']

export function MobileShell({ apps, wallpaperSrc }: MobileShellProps) {
  const { authMode, setViewMode, logout, openApp, closeApp, openWindows, focusedWindowId } =
    useDesktop()
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
  )

  useEffect(() => {
    const timer = window.setInterval(
      () =>
        setClock(new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })),
      15_000,
    )
    return () => window.clearInterval(timer)
  }, [])

  const visibleApps = apps.filter((app) => !app.adminOnly || authMode === 'admin')
  const dockApps = visibleApps.filter((app) => PINNED_IDS.includes(app.id))
  const activeId = focusedWindowId ?? openWindows[openWindows.length - 1] ?? null
  const activeApp = activeId ? visibleApps.find((a) => a.id === activeId) : null
  const ActiveComponent = activeApp?.component

  function handleLaunch(app: AppDefinition) {
    if (app.externalUrl) {
      window.open(app.externalUrl, '_blank', 'noopener,noreferrer')
    } else {
      openApp(app.id)
    }
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden text-white select-none">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${wallpaperSrc})` }}
      />
      <div className="absolute inset-0 bg-black/30" />

      {/* Mobile status bar */}
      <header className="relative z-20 flex h-9 items-center justify-between bg-black/45 px-4 text-xs font-medium backdrop-blur-xl">
        <span>{clock}</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setViewMode('classic')}
            className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] text-white/90"
          >
            <FileText className="size-3 text-ub-orange" />
            Classic
          </button>
          {authMode === 'admin' ? (
            <button
              type="button"
              onClick={() => openApp('admin')}
              className="inline-flex items-center gap-1 rounded-full bg-ub-orange/25 px-2 py-0.5 text-[10px] text-orange-200 border border-ub-orange/50"
            >
              <ShieldCheck className="size-3" />
              Admin
            </button>
          ) : null}
          <Link to="/lock" aria-label="Lock Screen">
            <Lock className="size-3.5 text-white/80" />
          </Link>
          <button type="button" onClick={logout} aria-label="Switch User">
            <LogOut className="size-3.5 text-white/80" />
          </button>
        </div>
      </header>

      {/* Mobile app grid */}
      <main className="window-scroll relative z-10 flex-1 overflow-y-auto px-5 py-6">
        <div className="grid grid-cols-4 gap-x-4 gap-y-6">
          {visibleApps.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => handleLaunch(app)}
              className="flex flex-col items-center gap-1.5 active:scale-90 transition-transform"
            >
              <div className="flex size-14 items-center justify-center rounded-2xl border border-white/15 bg-black/35 p-2.5 shadow-lg backdrop-blur-md">
                <img src={app.icon} alt={app.title} className="size-full object-contain" />
              </div>
              <span className="line-clamp-1 text-[11px] font-medium text-white drop-shadow">
                {app.title}
              </span>
            </button>
          ))}
        </div>
      </main>

      {/* Mobile bottom dock */}
      <nav className="relative z-20 mx-4 mb-4 flex items-center justify-around rounded-2xl border border-white/20 bg-black/55 px-3 py-2.5 shadow-2xl backdrop-blur-2xl">
        {dockApps.map((app) => (
          <button
            key={app.id}
            type="button"
            onClick={() => handleLaunch(app)}
            className="flex size-12 items-center justify-center rounded-xl bg-white/5 p-2 active:scale-90 transition-transform"
          >
            <img src={app.icon} alt={app.title} className="size-full object-contain" />
          </button>
        ))}
      </nav>

      {/* Full-screen active app sheet */}
      <AnimatePresence>
        {activeApp && ActiveComponent ? (
          <motion.div
            key={activeApp.id}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed inset-0 z-40 flex flex-col bg-[#1a1a1c]"
          >
            <div className="flex h-11 shrink-0 items-center justify-between border-b border-white/10 bg-ub-window-title px-3">
              <button
                type="button"
                onClick={() => closeApp(activeApp.id)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-ub-orange active:bg-white/10"
              >
                <ChevronLeft className="size-4" />
                Home
              </button>
              <span className="text-xs font-semibold text-white truncate">{activeApp.title}</span>
              <div className="w-14" />
            </div>

            <div className="relative flex-1 overflow-auto">
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    Loading {activeApp.title}...
                  </div>
                }
              >
                <ActiveComponent />
              </Suspense>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
