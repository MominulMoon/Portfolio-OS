import { useEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import type { AppDefinition } from '@/config/apps'
import { useDesktop } from '@/state/desktop-store'

interface DockProps {
  apps: AppDefinition[]
}

interface DockItemProps {
  mouseX: MotionValue<number>
  title: string
  icon: string
  isOpen?: boolean
  isFocused?: boolean
  onClick: () => void
}

function DockItem({
  mouseX,
  title,
  icon,
  isOpen = false,
  isFocused = false,
  onClick,
}: DockItemProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const bounceTimerRef = useRef<number | null>(null)
  const [hovered, setHovered] = useState(false)
  const [bouncing, setBouncing] = useState(false)

  useEffect(() => {
    return () => {
      if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current)
    }
  }, [])

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect()
    if (!bounds) return Infinity
    return val - (bounds.x + bounds.width / 2)
  })

  const sizeSync = useTransform(distance, [-140, 0, 140], [46, 68, 46])
  const size = useSpring(sizeSync, { mass: 0.12, stiffness: 210, damping: 16 })

  function handleClick() {
    setBouncing(true)
    onClick()
    if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current)
    bounceTimerRef.current = window.setTimeout(() => setBouncing(false), 520)
  }

  return (
    <div className="relative flex flex-col items-center">
      <AnimatePresence>
        {hovered ? (
          <motion.span
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
            className="pointer-events-none absolute bottom-full mb-3 whitespace-nowrap rounded-md border border-white/20 bg-[#1e1e1e]/90 px-2.5 py-1 text-xs font-medium text-white shadow-xl backdrop-blur-md"
          >
            {title}
          </motion.span>
        ) : null}
      </AnimatePresence>

      <motion.button
        ref={ref}
        type="button"
        style={{ width: size, height: size }}
        animate={bouncing ? { y: [0, -14, 0, -6, 0] } : { y: 0 }}
        transition={
          bouncing
            ? { duration: 0.48, ease: 'easeInOut' }
            : { type: 'spring', stiffness: 320, damping: 22 }
        }
        whileTap={{ scale: 0.92 }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={handleClick}
        aria-label={title}
        className={`flex items-center justify-center rounded-xl p-1.5 transition-colors cursor-pointer ${
          isFocused ? 'bg-white/15' : 'hover:bg-white/10'
        }`}
      >
        <img
          src={icon}
          alt={title}
          draggable={false}
          className="h-full w-full object-contain drop-shadow-md"
        />
      </motion.button>

      <span
        className={`mt-1 h-1 w-1 rounded-full transition-all duration-200 ${
          isFocused
            ? 'w-3 bg-ub-orange opacity-100'
            : isOpen
              ? 'bg-white/80 opacity-100'
              : 'opacity-0'
        }`}
      />
    </div>
  )
}

export function Dock({ apps }: DockProps) {
  const {
    authMode,
    openWindows,
    focusedWindowId,
    minimizedWindows,
    hasMaximizedWindow,
    openApp,
    focusApp,
    setAllAppsOpen,
    allAppsOpen,
  } = useDesktop()
  const mouseX = useMotionValue(Infinity)
  const [revealHovered, setRevealHovered] = useState(false)

  useEffect(() => {
    if (!hasMaximizedWindow) {
      setRevealHovered(false)
    }
  }, [hasMaximizedWindow])

  const isDockHidden = hasMaximizedWindow && !revealHovered && !allAppsOpen

  const dockApps = apps.filter(
    (app) =>
      (!app.adminOnly || authMode === 'admin') && (app.favourite || openWindows.includes(app.id)),
  )

  function handleAppClick(app: AppDefinition) {
    setRevealHovered(false)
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
    <>
      {hasMaximizedWindow ? (
        <div
          onMouseEnter={() => setRevealHovered(true)}
          aria-hidden="true"
          className="fixed bottom-0 left-1/2 z-[44] h-1.5 w-[min(720px,92vw)] -translate-x-1/2"
        />
      ) : null}

      <motion.nav
        aria-label="Application Dock"
        aria-hidden={isDockHidden}
        initial={{ y: 80, opacity: 0 }}
        animate={
          isDockHidden
            ? {
                y: 110,
                opacity: 0,
                pointerEvents: 'none' as const,
                transitionEnd: { visibility: 'hidden' as const },
              }
            : {
                y: 0,
                opacity: 1,
                visibility: 'visible' as const,
                pointerEvents: 'auto' as const,
              }
        }
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        onMouseEnter={() => {
          if (hasMaximizedWindow) setRevealHovered(true)
        }}
        onMouseMove={(e) => mouseX.set(e.pageX)}
        onMouseLeave={() => {
          mouseX.set(Infinity)
          setRevealHovered(false)
        }}
        className="fixed bottom-3 left-1/2 z-[45] flex h-[68px] -translate-x-1/2 items-end gap-1.5 rounded-2xl border border-white/20 bg-[#1a1a1c]/75 px-3 pb-1.5 pt-2 shadow-[0_14px_40px_rgba(0,0,0,0.55)] backdrop-blur-2xl select-none"
      >
        {dockApps.map((app) => {
          const isOpen = openWindows.includes(app.id)
          const isFocused = focusedWindowId === app.id && !minimizedWindows[app.id]
          return (
            <DockItem
              key={app.id}
              mouseX={mouseX}
              title={app.title}
              icon={app.icon}
              isOpen={isOpen}
              isFocused={isFocused}
              onClick={() => handleAppClick(app)}
            />
          )
        })}

        <div className="mx-1 mb-2.5 h-9 w-px bg-white/20" />

        <DockItem
          mouseX={mouseX}
          title="Show Applications"
          icon="/themes/Yaru/system/view-app-grid-symbolic.svg"
          isFocused={allAppsOpen}
          onClick={() => setAllAppsOpen(!allAppsOpen)}
        />
      </motion.nav>
    </>
  )
}
