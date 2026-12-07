import { Suspense, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Link2 } from 'lucide-react'
import { useDesktop } from '@/state/desktop-store'

interface DesktopWindowProps {
  id: string
  title: string
  zIndex: number
  initialIndex: number
  children: ReactNode
}

type WindowMode = 'normal' | 'maximized' | 'snap-left' | 'snap-right'
type ResizeAxis = 'e' | 's' | 'se'

export function DesktopWindow({ id, title, zIndex, initialIndex, children }: DesktopWindowProps) {
  const {
    focusedWindowId,
    minimizedWindows,
    setWindowMaximized,
    focusApp,
    minimizeApp,
    closeApp,
    notify,
  } = useDesktop()
  const [mode, setMode] = useState<WindowMode>('normal')
  const [snapPreview, setSnapPreview] = useState<'left' | 'right' | null>(null)
  const [position, setPosition] = useState(() => ({
    x: 110 + (initialIndex % 5) * 32,
    y: 52 + (initialIndex % 5) * 24,
  }))
  const [size, setSize] = useState(() => ({
    width: Math.min(840, window.innerWidth - 48),
    height: Math.min(540, window.innerHeight - 140),
  }))

  const isMaximized = mode === 'maximized'

  useEffect(() => {
    setWindowMaximized(id, isMaximized)
  }, [id, isMaximized, setWindowMaximized])

  useEffect(() => {
    return () => setWindowMaximized(id, false)
  }, [id, setWindowMaximized])

  async function copyLink() {
    const url = `${window.location.origin}/?app=${encodeURIComponent(id)}`
    try {
      await navigator.clipboard.writeText(url)
      notify({
        title: 'Link copied',
        body: url,
        icon: '/themes/Yaru/status/external-link.svg',
        sound: 'success',
      })
    } catch {
      notify({ title: 'Could not copy link', body: url, sound: 'error' })
    }
  }

  const dragOrigin = useRef<{ startX: number; startY: number; winX: number; winY: number } | null>(
    null,
  )
  const resizeOrigin = useRef<{
    axis: ResizeAxis
    startX: number
    startY: number
    width: number
    height: number
  } | null>(null)

  const isMinimized = Boolean(minimizedWindows[id])
  const isFocused = focusedWindowId === id

  function handleDragStart(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button')) return
    focusApp(id)
    let startWinX = position.x
    let startWinY = position.y
    if (mode !== 'normal') {
      startWinX = Math.max(
        8,
        Math.min(window.innerWidth - size.width - 8, event.clientX - size.width / 2),
      )
      startWinY = 32
      setPosition({ x: startWinX, y: startWinY })
      setMode('normal')
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    dragOrigin.current = {
      startX: event.clientX,
      startY: event.clientY,
      winX: startWinX,
      winY: startWinY,
    }
  }

  function handleDragMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragOrigin.current) return
    const nextX = Math.max(8, dragOrigin.current.winX + (event.clientX - dragOrigin.current.startX))
    const nextY = Math.max(
      30,
      dragOrigin.current.winY + (event.clientY - dragOrigin.current.startY),
    )
    setPosition({ x: nextX, y: nextY })

    if (event.clientX <= 28) setSnapPreview('left')
    else if (event.clientX >= window.innerWidth - 28) setSnapPreview('right')
    else setSnapPreview(null)
  }

  function handleDragEnd() {
    if (snapPreview === 'left') setMode('snap-left')
    else if (snapPreview === 'right') setMode('snap-right')
    setSnapPreview(null)
    dragOrigin.current = null
  }

  function startResize(axis: ResizeAxis, event: PointerEvent<HTMLDivElement>) {
    event.stopPropagation()
    focusApp(id)
    setMode('normal')
    event.currentTarget.setPointerCapture(event.pointerId)
    resizeOrigin.current = {
      axis,
      startX: event.clientX,
      startY: event.clientY,
      width: size.width,
      height: size.height,
    }
  }

  function moveResize(event: PointerEvent<HTMLDivElement>) {
    if (!resizeOrigin.current) return
    const { axis, startX, startY, width, height } = resizeOrigin.current
    const dx = event.clientX - startX
    const dy = event.clientY - startY
    setSize({
      width: axis === 's' ? width : Math.max(400, Math.min(window.innerWidth - 16, width + dx)),
      height:
        axis === 'e' ? height : Math.max(300, Math.min(window.innerHeight - 120, height + dy)),
    })
  }

  function endResize() {
    resizeOrigin.current = null
  }

  const layoutStyle =
    mode === 'maximized'
      ? { zIndex, left: 0, top: 28, width: '100vw', height: 'calc(100vh - 28px)' }
      : mode === 'snap-left'
        ? { zIndex, left: 8, top: 34, width: 'calc(50vw - 12px)', height: 'calc(100vh - 122px)' }
        : mode === 'snap-right'
          ? {
              zIndex,
              left: 'calc(50vw + 4px)',
              top: 34,
              width: 'calc(50vw - 12px)',
              height: 'calc(100vh - 122px)',
            }
          : { zIndex, left: position.x, top: position.y, width: size.width, height: size.height }

  return (
    <>
      {snapPreview ? (
        <div
          style={{ zIndex: zIndex - 1 }}
          className={`fixed top-9 bottom-[92px] w-[calc(50vw-16px)] rounded-xl border-2 border-ub-orange/70 bg-ub-orange/15 backdrop-blur-sm pointer-events-none ${
            snapPreview === 'left' ? 'left-2' : 'right-2'
          }`}
        />
      ) : null}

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
        style={layoutStyle}
        className={`fixed flex flex-col overflow-hidden bg-ub-cool-grey window-shadow ${
          isMaximized
            ? 'rounded-none border-0'
            : `rounded-xl border border-white/15 ${isFocused ? 'ring-1 ring-white/15' : 'brightness-90'}`
        }`}
      >
        <div
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onDoubleClick={() => setMode((prev) => (prev === 'maximized' ? 'normal' : 'maximized'))}
          className="flex h-9 shrink-0 items-center justify-between bg-ub-window-title/95 px-3 text-xs font-medium text-foreground select-none backdrop-blur-md cursor-grab active:cursor-grabbing"
        >
          <div className="w-16" />
          <span className="truncate">{title}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void copyLink()}
              title="Copy link to this window"
              aria-label="Copy link to this window"
              className="mr-1 hidden size-5 items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/25 hover:text-white cursor-pointer sm:flex"
            >
              <Link2 className="size-3" />
            </button>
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
              onClick={() => setMode((prev) => (prev === 'maximized' ? 'normal' : 'maximized'))}
              title={mode === 'maximized' ? 'Restore' : 'Maximize'}
              className="flex size-5 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/25 cursor-pointer"
            >
              <img
                src={
                  mode === 'maximized'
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

        <div className="window-scroll relative flex-1 overflow-auto bg-[#1e1e1e]">
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                Loading {title}...
              </div>
            }
          >
            {children}
          </Suspense>
        </div>

        {/* Edge & corner resize handles (hidden while maximized) */}
        {!isMaximized ? (
          <>
            <div
              onPointerDown={(e) => startResize('e', e)}
              onPointerMove={moveResize}
              onPointerUp={endResize}
              className="absolute top-9 right-0 bottom-3 w-1.5 cursor-ew-resize"
            />
            <div
              onPointerDown={(e) => startResize('s', e)}
              onPointerMove={moveResize}
              onPointerUp={endResize}
              className="absolute right-3 bottom-0 left-0 h-1.5 cursor-ns-resize"
            />
            <div
              onPointerDown={(e) => startResize('se', e)}
              onPointerMove={moveResize}
              onPointerUp={endResize}
              className="absolute right-0 bottom-0 size-3.5 cursor-nwse-resize"
            />
          </>
        ) : null}
      </motion.section>
    </>
  )
}
