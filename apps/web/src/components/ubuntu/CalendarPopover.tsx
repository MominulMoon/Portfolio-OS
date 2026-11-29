import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { BellOff, ChevronLeft, ChevronRight } from 'lucide-react'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function CalendarPopover() {
  const [now, setNow] = useState(() => new Date())
  const [viewYear, setViewYear] = useState(() => now.getFullYear())
  const [viewMonth, setViewMonth] = useState(() => now.getMonth())
  const [dnd, setDnd] = useState(false)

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
      className="fixed top-8 left-1/2 z-50 flex w-[min(600px,calc(100vw-16px))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-white/15 bg-ub-cool-grey/92 shadow-2xl backdrop-blur-2xl sm:flex-row"
    >
      <div className="flex flex-1 flex-col justify-between border-b border-white/10 p-4 sm:border-b-0 sm:border-r">
        <div>
          <div className="font-mono text-2xl font-light tracking-tight text-white">{liveTime}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">{timezone}</div>
        </div>

        <div className="my-6 flex flex-col items-center justify-center gap-2 text-center text-muted-foreground">
          <BellOff className="size-8 opacity-45" />
          <span className="text-xs">No Notifications</span>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs">
          <span className="text-foreground/85">Do Not Disturb</span>
          <button
            type="button"
            role="switch"
            aria-checked={dnd}
            onClick={() => setDnd((prev) => !prev)}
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
