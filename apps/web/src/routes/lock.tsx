import { useEffect, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { motion } from 'framer-motion'
import { PROFILE } from '@/config/profile'
import { useDesktop } from '@/state/desktop-store'

export const Route = createFileRoute('/lock')({
  component: LockScreenPage,
})

function LockScreenPage() {
  const { wallpaper } = useDesktop()
  const navigate = useNavigate()
  const [now, setNow] = useState(() => new Date())

  const activeWallpaper = PROFILE.wallpapers.find((w) => w.id === wallpaper) ?? PROFILE.wallpapers[1]

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 10_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    function handleKeyUnlock() {
      navigate({ to: '/' })
    }
    window.addEventListener('keydown', handleKeyUnlock)
    return () => window.removeEventListener('keydown', handleKeyUnlock)
  }, [navigate])

  const time = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  const date = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
      onClick={() => navigate({ to: '/' })}
      className="relative flex h-full w-full cursor-pointer flex-col items-center justify-center overflow-hidden select-none"
    >
      <div
        className="absolute inset-0 scale-105 bg-cover bg-center blur-md brightness-75"
        style={{ backgroundImage: `url(${activeWallpaper.src})` }}
      />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="relative z-10 flex flex-col items-center text-white drop-shadow-lg"
      >
        <div className="text-7xl font-light tracking-tight">{time}</div>
        <div className="mt-2 text-2xl font-light">{date}</div>
        <motion.div
          animate={{ opacity: [0.65, 1, 0.65] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          className="mt-12 rounded-full bg-black/40 px-4 py-1.5 text-sm text-white/90 backdrop-blur-md"
        >
          Click or press any key to unlock
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
