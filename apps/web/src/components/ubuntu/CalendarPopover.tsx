import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell, BellOff, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useDesktop } from '@/state/desktop-store'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function timeAgo(timestamp: number): string {
  const seconds = Math.max(1, Math.round((Date.now() - timestamp) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  return `${hours} h ago`
}

export function CalendarPopover() {
  const { notifications, dnd, setDnd, dismissNotification, clearNotifications } = useDesktop()
  const [now, setNow] = useState(() => new Date())
  const [viewYear, setViewYear] = useState(() => now.getFullYear())
  const [viewMonth, setViewMonth] = useState(() => now.getMonth())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate()

  const cells: Array<{ day: number; currentMonth: boolean; isToday: boolean }> = []

  for (let i = firstDayOfMonth - 1; i >= 0; i -= 1) {
    cells.push({ day: daysInPrevMonth - i, currentMonth: false, isToday: false })
  }

  for (let d = 1; d <= daysInMonth; d += 1) {
    const isToday =
      d === now.getDate() && viewMonth === now.getMonth() && viewYear === now.getFullYear()
    cells.push({ day: d, currentMonth: true, isToday })
  }

  let nextDay = 1
  while (cells.length < 42) {
    cells.push({ day: nextDay, currentMonth: false, isToday: false })
    nextDay += 1
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  function jumpToToday() {
    setViewYear(now.getFullYear())
    setViewMonth(now.getMonth())
  }

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  })

  const fullWeekday = now.toLocaleDateString('en-US', { weekday: 'long' })
  const fullDate = now.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
  const liveTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className="fixed top-8 left-1/2 z-50 flex w-[min(600px,calc(100vw-16px))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-white/15 bg-ub-cool-grey/92 shadow-2xl backdrop-blur-2xl select-none sm:flex-row"
    >
      <div className="flex max-h-[calc(100vh-64px)] flex-1 flex-col justify-between border-b border-white/10 p-4 sm:max-h-none sm:border-b-0 sm:border-r">
        <div>
          <div className="font-mono text-2xl font-light tracking-tight text-white">{liveTime}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">{timezone}</div>
        </div>

        <div className="my-4 flex max-h-52 min-h-0 flex-1 flex-col overflow-hidden sm:max-h-none">
          <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Bell className="size-3" />
              Notifications
              {notifications.length ? (
                <span className="rounded-full bg-white/10 px-1.5 py-px text-[10px]">
                  {notifications.length}
                </span>
              ) : null}
            </span>
            {notifications.length ? (
              <button
                type="button"
                onClick={clearNotifications}
                className="rounded px-1.5 py-0.5 text-[10px] hover:bg-white/10 hover:text-foreground cursor-pointer"
              >
                Clear all
              </button>
            ) : null}
          </div>

          <div className="window-scroll flex-1 overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {notifications.length === 0 ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground"
                >
                  <BellOff className="size-8 opacity-45" />
                  <span className="text-xs">No Notifications</span>
                </motion.div>
              ) : (
                notifications.map((n) => (
                  <motion.div
                    key={n.id}
                    layout
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    className="group mb-1.5 flex items-start gap-2.5 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-2"
                  >
                    {n.icon ? (
                      <img
                        src={n.icon}
                        alt=""
                        className="mt-0.5 size-6 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-ub-orange/20">
                        <Bell className="size-3 text-ub-orange" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-white">{n.title}</div>
                      {n.body ? (
                        <div className="mt-0.5 line-clamp-2 text-[11px] text-foreground/75">
                          {n.body}
                        </div>
                      ) : null}
                      <div className="mt-0.5 text-[10px] text-muted-foreground">
                        {timeAgo(n.timestamp)}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Dismiss notification"
                      onClick={() => dismissNotification(n.id)}
                      className="rounded p-0.5 text-white/40 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <X className="size-3" />
                    </button>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs">
          <span className="text-foreground/85">Do Not Disturb</span>
          <button
            type="button"
            role="switch"
            aria-checked={dnd}
            onClick={() => setDnd(!dnd)}
            className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer ${
              dnd ? 'bg-ub-orange' : 'bg-white/20'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform ${
                dnd ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      <div className="w-full p-4 sm:w-72">
        <div className="mb-3 flex items-start justify-between">
          <div>
            <div className="text-xs font-medium text-muted-foreground">{fullWeekday}</div>
            <div className="text-base font-semibold text-white">{fullDate}</div>
          </div>
          <button
            type="button"
            onClick={jumpToToday}
            className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] text-foreground transition hover:bg-white/20 cursor-pointer"
          >
            Today
          </button>
        </div>

        <div className="mb-2 flex items-center justify-between text-xs font-medium text-white">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="rounded p-1 hover:bg-white/10 cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span>{monthTitle}</span>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="rounded p-1 hover:bg-white/10 cursor-pointer"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground">
          {WEEKDAYS.map((label, i) => (
            <div key={i} className="py-1 font-semibold">
              {label}
            </div>
          ))}
          {cells.map((cell, idx) => (
            <div
              key={idx}
              className={`flex size-8 items-center justify-center rounded-full text-xs transition ${
                cell.isToday
                  ? 'bg-ub-orange font-bold text-white shadow'
                  : cell.currentMonth
                    ? 'text-foreground/90 hover:bg-white/10'
                    : 'text-white/25'
              }`}
            >
              {cell.day}
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  )
}
