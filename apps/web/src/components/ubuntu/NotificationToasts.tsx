import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell, X } from 'lucide-react'
import { useDesktop } from '@/state/desktop-store'

const TOAST_TTL_MS = 5500
const MAX_VISIBLE = 3

/**
 * GNOME-style notification banners shown under the top bar.
 * Notifications are also kept in the calendar popover (message tray);
 * Do Not Disturb silences both the banner and the sound.
 */
export function NotificationToasts() {
  const { notifications, dnd, dismissNotification } = useDesktop()
  const [visible, setVisible] = useState<string[]>([])
  const timers = useRef(new Map<string, number>())
  const seen = useRef(new Set<string>())

  useEffect(() => {
    const fresh = notifications.filter((n) => !seen.current.has(n.id))
    for (const n of fresh) seen.current.add(n.id)
    if (fresh.length === 0) return

    // Drop banners whose notification was cleared from the tray.
    setVisible((prev) => prev.filter((id) => notifications.some((n) => n.id === id)))
    if (dnd) return

    setVisible((prev) => [...fresh.map((n) => n.id), ...prev].slice(0, MAX_VISIBLE))
    for (const n of fresh) {
      const timer = window.setTimeout(() => {
        setVisible((prev) => prev.filter((id) => id !== n.id))
        timers.current.delete(n.id)
      }, TOAST_TTL_MS)
      timers.current.set(n.id, timer)
    }
  }, [notifications, dnd])

  // DND turned on: hide what is on screen right now.
  useEffect(() => {
    if (dnd) setVisible([])
  }, [dnd])

  useEffect(() => {
    const pending = timers.current
    return () => {
      for (const timer of pending.values()) window.clearTimeout(timer)
      pending.clear()
    }
  }, [])

  const toasts = visible
    .map((id) => notifications.find((n) => n.id === id))
    .filter((n): n is NonNullable<typeof n> => Boolean(n))

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed top-9 left-1/2 z-[60] flex w-[min(360px,calc(100vw-24px))] -translate-x-1/2 flex-col gap-2"
    >
      <AnimatePresence initial={false}>
        {toasts.map((n) => (
          <motion.div
            key={n.id}
            layout
            initial={{ opacity: 0, y: -24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 90, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={() => dismissNotification(n.id)}
            className="pointer-events-auto flex cursor-pointer items-start gap-3 rounded-xl border border-white/15 bg-[#242426]/95 px-3 py-2.5 text-foreground shadow-2xl backdrop-blur-2xl select-none"
          >
            {n.icon ? (
              <img src={n.icon} alt="" className="mt-0.5 size-8 shrink-0 rounded-lg object-cover" />
            ) : (
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-ub-orange/20">
                <Bell className="size-4 text-ub-orange" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">{n.title}</div>
              {n.body ? (
                <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-foreground/80">
                  {n.body}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={(e) => {
                e.stopPropagation()
                dismissNotification(n.id)
              }}
              className="rounded p-0.5 text-white/50 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
