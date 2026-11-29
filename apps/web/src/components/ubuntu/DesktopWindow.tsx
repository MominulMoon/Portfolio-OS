import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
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
    x: 84 + (initialIndex % 5) * 28,
    y: 44 + (initialIndex % 5) * 22,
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
    const nextX = Math.max(56, dragOrigin.current.winX + (event.clientX - dragOrigin.current.startX))
    const nextY = Math.max(28, dragOrigin.current.winY + (event.clientY - dragOrigin.current.startY))
    setPosition({ x: nextX, y: nextY })
  }

  function handleDragEnd() {
    dragOrigin.current = null
  }

  if (isMinimized) return null

  return (
    <section
      onMouseDown={() => focusApp(id)}
      style={
        maximized
          ? { zIndex, left: 56, top: 28, width: 'calc(100vw - 56px)', height: 'calc(100vh - 28px)' }
          : {
              zIndex,
              left: position.x,
              top: position.y,
              width: 'min(820px, calc(100vw - 96px))',
              height: 'min(560px, calc(100vh - 80px))',
            }
      }
      className={`fixed flex flex-col overflow-hidden border border-black/60 bg-ub-cool-grey window-shadow ${
        maximized ? 'rounded-none' : 'rounded-lg'
      } ${isFocused ? '' : 'brightness-90'}`}
    >
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onDoubleClick={() => setMaximized((prev) => !prev)}
        className="flex h-9 shrink-0 items-center justify-between bg-ub-window-title px-3 text-xs font-medium text-foreground select-none cursor-grab active:cursor-grabbing"
      >
        <div className="w-16" />
        <span className="truncate">{title}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => minimizeApp(id)}
            title="Minimize"
            className="flex size-5 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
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
            className="flex size-5 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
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
            className="flex size-5 items-center justify-center rounded-full bg-ub-orange hover:bg-ub-orange/85 cursor-pointer"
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
    </section>
  )
}
