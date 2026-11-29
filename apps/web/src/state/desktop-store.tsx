import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { applyColorTheme } from '@/config/themes'

export interface CustomFolder {
  id: string
  name: string
}

interface DesktopContextValue {
  wallpaper: string
  setWallpaper: (id: string) => void
  themeId: string
  setThemeId: (id: string) => void
  brightness: number
  setBrightness: (value: number) => void
  volume: number
  setVolume: (value: number) => void
  isBooting: boolean
  isShutDown: boolean
  shutDown: () => void
  powerOn: () => void
  openWindows: string[]
  minimizedWindows: Record<string, boolean>
  focusedWindowId: string | null
  allAppsOpen: boolean
  setAllAppsOpen: (open: boolean) => void
  customFolders: CustomFolder[]
  addFolder: (name: string) => void
  openApp: (id: string) => void
  closeApp: (id: string) => void
  minimizeApp: (id: string) => void
  focusApp: (id: string) => void
}

const DesktopContext = createContext<DesktopContextValue | null>(null)

export function DesktopProvider({ children }: { children: ReactNode }) {
  const [wallpaper, setWallpaperState] = useState(
    () => localStorage.getItem('ub-wallpaper') ?? 'wall-2',
  )
  const [themeId, setThemeIdState] = useState(
    () => localStorage.getItem('ub-theme') ?? 'ubuntu-orange',
  )
  const [brightness, setBrightness] = useState(100)
  const [volume, setVolume] = useState(75)
  const [isBooting, setIsBooting] = useState(() => !sessionStorage.getItem('ub-booted'))
  const [isShutDown, setIsShutDown] = useState(false)
  const [openWindows, setOpenWindows] = useState<string[]>(['about'])
  const [minimizedWindows, setMinimizedWindows] = useState<Record<string, boolean>>({})
  const [focusedWindowId, setFocusedWindowId] = useState<string | null>('about')
  const [allAppsOpen, setAllAppsOpen] = useState(false)
  const [customFolders, setCustomFolders] = useState<CustomFolder[]>(() => {
    try {
      const saved = localStorage.getItem('ub-folders')
      return saved ? (JSON.parse(saved) as CustomFolder[]) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    applyColorTheme(themeId)
  }, [themeId])

  useEffect(() => {
    if (!isBooting) return
    const timer = window.setTimeout(() => {
      setIsBooting(false)
      sessionStorage.setItem('ub-booted', 'true')
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [isBooting])

  function setWallpaper(id: string) {
    setWallpaperState(id)
    localStorage.setItem('ub-wallpaper', id)
  }

  function setThemeId(id: string) {
    setThemeIdState(id)
    localStorage.setItem('ub-theme', id)
  }

  function openApp(id: string) {
    setAllAppsOpen(false)
    setOpenWindows((prev) => (prev.includes(id) ? prev : [...prev, id]))
    setMinimizedWindows((prev) => ({ ...prev, [id]: false }))
    setFocusedWindowId(id)
  }

  function closeApp(id: string) {
    setOpenWindows((prev) => {
      const next = prev.filter((item) => item !== id)
      setFocusedWindowId((curr) => (curr === id ? (next[next.length - 1] ?? null) : curr))
      return next
    })
    setMinimizedWindows((prev) => ({ ...prev, [id]: false }))
  }

  function minimizeApp(id: string) {
    setMinimizedWindows((prev) => ({ ...prev, [id]: true }))
    setFocusedWindowId((curr) => (curr === id ? null : curr))
  }

  function focusApp(id: string) {
    setMinimizedWindows((prev) => ({ ...prev, [id]: false }))
    setOpenWindows((prev) => [...prev.filter((item) => item !== id), id])
    setFocusedWindowId(id)
  }

  function addFolder(name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    setCustomFolders((prev) => {
      const next = [...prev, { id: `folder-${Date.now()}`, name: trimmed }]
      localStorage.setItem('ub-folders', JSON.stringify(next))
      return next
    })
  }

  function shutDown() {
    setIsShutDown(true)
  }

  function powerOn() {
    setIsShutDown(false)
    setIsBooting(true)
  }

  return (
    <DesktopContext.Provider
      value={{
        wallpaper,
        setWallpaper,
        themeId,
        setThemeId,
        brightness,
        setBrightness,
        volume,
        setVolume,
        isBooting,
        isShutDown,
        shutDown,
        powerOn,
        openWindows,
        minimizedWindows,
        focusedWindowId,
        allAppsOpen,
        setAllAppsOpen,
        customFolders,
        addFolder,
        openApp,
        closeApp,
        minimizeApp,
        focusApp,
      }}
    >
      {children}
    </DesktopContext.Provider>
  )
}

export function useDesktop() {
  const ctx = useContext(DesktopContext)
  if (!ctx) {
    throw new Error('useDesktop must be used inside DesktopProvider')
  }
  return ctx
}
