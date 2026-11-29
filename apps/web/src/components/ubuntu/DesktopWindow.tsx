import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useDesktop } from '@/state/desktop-store'

interface DesktopWindowProps {
  id: string
  title: string
  zIndex: number
  initialIndex: number
  children: ReactNode
}

export function DesktopWindow({ id, title, zIndex, initialIndex, children }: DesktopWindowProps) {
  const { focusedWindowId, minimizedWindows, focusApp, minimizeApp, closeApp } = useDesktop()
  const [maximized, setMaximized] = useState(false)
  const [position, setPosition] = useState(() => ({
    x: 110 + (initialIndex % 5) * 32,
    y: 52 + (initialIndex % 5) * 24,
  }))

  const dragOrigin = useRef<{ startX: number; startY: number; winX: number; winY: number } | null>(
    null,
  )

  const isMinimized = Boolean(minimizedWindows[id])
  const isFocused = focusedWindowId === id

  function handleDragStart(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button')) return
    focusApp(id)
    if (maximized) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragOrigin.current = {
      startX: event.clientX,
      startY: event.clientY,
      winX: position.x,
      winY: position.y,
    }
  }

  function handleDragMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragOrigin.current) return
    const nextX = Math.max(8, dragOrigin.current.winX + (event.clientX - dragOrigin.current.startX))
    const nextY = Math.max(30, dragOrigin.current.winY + (event.clientY - dragOrigin.current.startY))
    setPosition({ x: nextX, y: nextY })
  }

  function handleDragEnd() {
    dragOrigin.current = null
  }

  return (
    <motion.section
      onMouseDown={() => focusApp(id)}
      initial={{ opacity: 0, scale: 0.88, y: 28 }}
      animate={
        isMinimized
          ? { opacity: 0, scale: 0.22, y: 320, pointerEvents: 'none' as const }
          : { opacity: 1, scale: 1, y: 0, pointerEvents: 'auto' as const }
      }
      exit={{ opacity: 0, scale: 0.9, y: 18 }}
      transition={{ type: 'spring', stiffness: 360, damping: 28, mass: 0.7 }}
      style={
        maximized
          ? {
              zIndex,
              left: 8,
              top: 34,
              width: 'calc(100vw - 16px)',
              height: 'calc(100vh - 122px)',
            }
          : {
              zIndex,
              left: position.x,
              top: position.y,
              width: 'min(840px, calc(100vw - 48px))',
              height: 'min(540px, calc(100vh - 140px))',
            }
      }
      className={`fixed flex flex-col overflow-hidden rounded-xl border border-white/15 bg-ub-cool-grey window-shadow transition-[width,height] duration-200 ${
        isFocused ? 'ring-1 ring-white/15' : 'brightness-90'
      }`}
    >
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onDoubleClick={() => setMaximized((prev) => !prev)}
        className="flex h-9 shrink-0 items-center justify-between bg-ub-window-title/95 px-3 text-xs font-medium text-foreground select-none backdrop-blur-md cursor-grab active:cursor-grabbing"
      >
        <div className="w-16" />
        <span className="truncate">{title}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => minimizeApp(id)}
            title="Minimize"
            className="flex size-5 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/25 cursor-pointer"
          >
            <img
              src="/themes/Yaru/window/window-minimize-symbolic.svg"
              alt="Minimize"
              className="size-3.5"
            />
          </button>
          <button
            type="button"
            onClick={() => setMaximized((prev) => !prev)}
            title={maximized ? 'Restore' : 'Maximize'}
            className="flex size-5 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/25 cursor-pointer"
          >
            <img
              src={
                maximized
                  ? '/themes/Yaru/window/window-restore-symbolic.svg'
                  : '/themes/Yaru/window/window-maximize-symbolic.svg'
              }
              alt="Toggle Maximize"
              className="size-3.5"
            />
          </button>
          <button
            type="button"
            onClick={() => closeApp(id)}
            title="Close"
            className="flex size-5 items-center justify-center rounded-full bg-ub-orange transition hover:bg-ub-orange/80 cursor-pointer"
          >
            <img
              src="/themes/Yaru/window/window-close-symbolic.svg"
              alt="Close"
              className="size-3.5"
            />
          </button>
        </div>
      </div>

      <div className="window-scroll relative flex-1 overflow-auto bg-[#1e1e1e]">{children}</div>
    </motion.section>
  )
}
