import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { FileText, LogOut, ShieldCheck } from 'lucide-react'
import { CalendarPopover } from '@/components/ubuntu/CalendarPopover'
import { useDesktop } from '@/state/desktop-store'

export function TopBar() {
  const {
    authMode,
    setViewMode,
    logout,
    brightness,
    setBrightness,
    volume,
    setVolume,
    openApp,
    shutDown,
    setAllAppsOpen,
    allAppsOpen,
  } = useDesktop()
  const [menuOpen, setMenuOpen] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [clock, setClock] = useState(() => formatClock(new Date()))
  const menuRef = useRef<HTMLDivElement>(null)
  const calendarRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = window.setInterval(() => setClock(formatClock(new Date())), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
      if (calendarRef.current && !calendarRef.current.contains(event.target as Node)) {
        setCalendarOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex h-7 items-center justify-between bg-ub-grey/80 px-2 text-xs text-foreground shadow-md backdrop-blur-xl select-none">
      <div className="flex h-full items-center gap-2">
        <button
          type="button"
          onClick={() => setAllAppsOpen(!allAppsOpen)}
          className="h-full border-b-2 border-transparent px-2.5 font-medium transition hover:border-ub-orange cursor-pointer"
        >
          Activities
        </button>
        <button
          type="button"
          onClick={() => setViewMode('classic')}
          title="Switch to fast Recruiter / Classic single-page view"
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/8 px-2 py-0.5 text-[10px] font-medium text-white/85 transition hover:border-ub-orange/60 hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <FileText className="size-3 text-ub-orange" />
          Classic View
        </button>
        {authMode === 'admin' ? (
          <button
            type="button"
            onClick={() => openApp('admin')}
            className="inline-flex items-center gap-1 rounded-full bg-ub-orange/20 px-2 py-0.5 text-[10px] font-semibold text-orange-200 border border-ub-orange/40 hover:bg-ub-orange/30 cursor-pointer"
          >
            <ShieldCheck className="size-3" />
            Admin
          </button>
        ) : null}
      </div>

      <div ref={calendarRef} className="relative h-full">
        <button
          type="button"
          onClick={() => {
            setCalendarOpen((prev) => !prev)
            setMenuOpen(false)
          }}
          className={`h-full border-b-2 px-3 font-medium tracking-wide transition cursor-pointer ${
            calendarOpen
              ? 'border-ub-orange text-white'
              : 'border-transparent hover:border-white/30'
          }`}
        >
          {clock}
        </button>

        <AnimatePresence>{calendarOpen ? <CalendarPopover /> : null}</AnimatePresence>
      </div>

      <div ref={menuRef} className="relative h-full">
        <button
          type="button"
          onClick={() => {
            setMenuOpen((prev) => !prev)
            setCalendarOpen(false)
          }}
          className={`flex h-full items-center gap-2.5 border-b-2 px-2.5 transition cursor-pointer ${
            menuOpen ? 'border-ub-orange' : 'border-transparent hover:border-white/30'
          }`}
        >
          <img
            src="/themes/Yaru/status/network-wireless-signal-good-symbolic.svg"
            alt="WiFi"
            className="size-3.5"
          />
          <img
            src="/themes/Yaru/status/audio-volume-medium-symbolic.svg"
            alt="Volume"
            className="size-3.5"
          />
          <img
            src="/themes/Yaru/status/battery-good-symbolic.svg"
            alt="Battery"
            className="size-3.5"
          />
          <span className="size-0 border-x-4 border-t-4 border-x-transparent border-t-white/90" />
        </button>

        <AnimatePresence>
          {menuOpen ? (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="absolute top-8 right-1 w-64 origin-top-right rounded-xl border border-white/15 bg-ub-cool-grey/90 p-3 text-xs shadow-2xl backdrop-blur-2xl"
            >
              <div className="space-y-3 border-b border-white/10 pb-3">
                <label className="flex items-center gap-2.5">
                  <img
                    src="/themes/Yaru/status/audio-headphones-symbolic.svg"
                    alt="Volume"
                    className="size-4"
                  />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="h-1 flex-1 accent-ub-orange cursor-pointer"
                  />
                </label>

                <label className="flex items-center gap-2.5">
                  <img
                    src="/themes/Yaru/status/display-brightness-symbolic.svg"
                    alt="Brightness"
                    className="size-4"
                  />
                  <input
                    type="range"
                    min={45}
                    max={100}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="h-1 flex-1 accent-ub-orange cursor-pointer"
                  />
                </label>
              </div>

              <div className="mt-2 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    openApp('settings')
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-white/10 cursor-pointer"
                >
                  <img
                    src="/themes/Yaru/status/emblem-system-symbolic.svg"
                    alt="Settings"
                    className="size-4"
                  />
                  <span>Settings</span>
                </button>

                <Link
                  to="/lock"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-white/10"
                >
                  <img
                    src="/themes/Yaru/status/changes-prevent-symbolic.svg"
                    alt="Lock"
                    className="size-4"
                  />
                  <span>Lock</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    logout()
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-white/10 cursor-pointer"
                >
                  <LogOut className="size-4" />
                  <span>Switch User / Log Out</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    shutDown()
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-red-300 hover:bg-white/10 cursor-pointer"
                >
                  <img
                    src="/themes/Yaru/status/system-shutdown-symbolic.svg"
                    alt="Power Off"
                    className="size-4"
                  />
                  <span>Power Off</span>
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </header>
  )
}

function formatClock(date: Date) {
  return date.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
