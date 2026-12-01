import { useRef, useState, type PointerEvent } from 'react'
import { motion } from 'framer-motion'
import type { IconPosition } from '@/state/desktop-store'

interface DesktopIconProps {
  id: string
  title: string
  icon: string
  position: IconPosition
  draggable: boolean
  onMoveEnd: (id: string, pos: IconPosition) => void
  onLaunch: () => void
}

export function DesktopIcon({
  id,
  title,
  icon,
  position,
  draggable,
  onMoveEnd,
  onLaunch,
}: DesktopIconProps) {
  const [dragPos, setDragPos] = useState<IconPosition | null>(null)
  const originRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(
    null,
  )

  const current = dragPos ?? position

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!draggable || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    originRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      baseX: current.x,
      baseY: current.y,
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (!originRef.current) return
    const dx = event.clientX - originRef.current.startX
    const dy = event.clientY - originRef.current.startY
    if (!dragPos && Math.hypot(dx, dy) < 5) return
    setDragPos({
      x: Math.max(8, Math.min(window.innerWidth - 88, originRef.current.baseX + dx)),
      y: Math.max(36, Math.min(window.innerHeight - 160, originRef.current.baseY + dy)),
    })
  }

  function handlePointerUp() {
    if (dragPos) {
      onMoveEnd(id, dragPos)
      setDragPos(null)
    }
    originRef.current = null
  }

  return (
    <motion.button
      type="button"
      style={{ left: current.x, top: current.y }}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={onLaunch}
      title={draggable ? `${title} (drag to move, double-click to open)` : title}
      className={`fixed z-10 flex w-20 flex-col items-center gap-1 rounded-lg p-2 text-center transition-colors hover:bg-white/15 focus:bg-ub-orange/40 focus:outline-none select-none ${
        draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      }`}
    >
      <img
        src={icon}
        alt={title}
        draggable={false}
        className="size-11 object-contain drop-shadow"
      />
      <span className="line-clamp-2 text-[11px] font-medium text-white drop-shadow">{title}</span>
    </motion.button>
  )
}
