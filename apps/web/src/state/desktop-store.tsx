import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { PROFILE, type ProfileConfig } from '@/config/profile'
import { applyColorTheme } from '@/config/themes'
import { api } from '@/lib/api'
import {
  playSound,
  setSoundEnabled as persistSoundEnabled,
  isSoundEnabled,
  type SoundKind,
} from '@/lib/sounds'
import { HOME_PARTS, makeDirectory, mutateShell } from '@/lib/vfs'

export type AuthMode = 'unauthenticated' | 'guest' | 'admin'
export type ViewMode = 'desktop' | 'classic'

export interface IconPosition {
  x: number
  y: number
}

/** Parameters handed to an app when it is opened (e.g. a path for Files). */
export interface AppLaunch {
  id: string
  params: Record<string, unknown>
  /** Increments on every launch so apps can react even when already open. */
  nonce: number
}

/** A GNOME-style notification: shown as a toast and kept in the calendar/message tray. */
export interface AppNotification {
  id: string
  title: string
  body?: string
  /** Image URL (e.g. an app icon); falls back to a bell icon. */
  icon?: string
  timestamp: number
}

export interface NotifyInput {
  title: string
  body?: string
  icon?: string
  /** Sound to play. Omit for the default notification chime, `false` for silent. */
  sound?: SoundKind | false
}

interface DesktopContextValue {
  authMode: AuthMode
  adminToken: string | null
  viewMode: ViewMode
  setViewMode: (mode: ViewMode) => void
  loginAsGuest: () => void
  loginAsAdmin: (password: string) => Promise<{ ok: boolean; error?: string }>
  logout: () => void
  profile: ProfileConfig
  setProfileData: (next: Partial<ProfileConfig>) => void
  projectsVersion: number
  bumpProjectsVersion: () => void
  iconPositions: Record<string, IconPosition>
  updateIconPosition: (id: string, pos: IconPosition) => void
  resetIconPositions: () => void
  wallpaper: string
  setWallpaper: (id: string) => void
  themeId: string
  setThemeId: (id: string) => void
  brightness: number
  setBrightness: (value: number) => void
  volume: number
  setVolume: (value: number) => void
  soundsEnabled: boolean
  setSoundsEnabled: (value: boolean) => void
  notifications: AppNotification[]
  notify: (input: NotifyInput) => void
  dismissNotification: (id: string) => void
  clearNotifications: () => void
  dnd: boolean
  setDnd: (value: boolean) => void
  isBooting: boolean
  isShutDown: boolean
  shutDown: () => void
  powerOn: () => void
  openWindows: string[]
  minimizedWindows: Record<string, boolean>
  maximizedWindows: Record<string, boolean>
  hasMaximizedWindow: boolean
  setWindowMaximized: (id: string, maximized: boolean) => void
  focusedWindowId: string | null
  allAppsOpen: boolean
  setAllAppsOpen: (open: boolean) => void
  /** The most recent launch request (params included) for any app. */
  lastLaunch: AppLaunch | null
  addFolder: (name: string) => { ok: boolean; error?: string }
  openApp: (id: string, params?: Record<string, unknown>) => void
  closeApp: (id: string) => void
  minimizeApp: (id: string) => void
  focusApp: (id: string) => void
}

const DesktopContext = createContext<DesktopContextValue | null>(null)

function readNumber(key: string, fallback: number, min: number, max: number): number {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    const value = Number(raw)
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
  } catch {
    return fallback
  }
}

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : raw === '1'
  } catch {
    return fallback
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // storage unavailable — the setting still applies for this session
  }
}

export function DesktopProvider({ children }: { children: ReactNode }) {
  const [authMode, setAuthMode] = useState<AuthMode>(() => {
    const saved = sessionStorage.getItem('ub-auth-mode')
    return saved === 'guest' || saved === 'admin' ? saved : 'unauthenticated'
  })
  const [adminToken, setAdminToken] = useState<string | null>(() =>
    sessionStorage.getItem('ub-admin-token'),
  )
  const [viewMode, setViewModeState] = useState<ViewMode>(() =>
    sessionStorage.getItem('ub-view-mode') === 'classic' ? 'classic' : 'desktop',
  )
  const [profile, setProfile] = useState<ProfileConfig>(PROFILE)
  const [projectsVersion, setProjectsVersion] = useState(0)
  const [iconPositions, setIconPositions] = useState<Record<string, IconPosition>>({})
  const [wallpaper, setWallpaperState] = useState(
    () => localStorage.getItem('ub-wallpaper') ?? 'wall-2',
  )
  const [themeId, setThemeIdState] = useState(
    () => localStorage.getItem('ub-theme') ?? 'ubuntu-orange',
  )
  const [brightness, setBrightnessState] = useState(() => readNumber('ub-brightness', 100, 45, 100))
  const [volume, setVolumeState] = useState(() => readNumber('ub-volume', 75, 0, 100))
  const [soundsEnabled, setSoundsEnabledState] = useState(() => isSoundEnabled())
  const [dnd, setDndState] = useState(() => readFlag('ub-dnd', false))
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [isBooting, setIsBooting] = useState(() => !sessionStorage.getItem('ub-booted'))
  const [isShutDown, setIsShutDown] = useState(false)
  const [openWindows, setOpenWindows] = useState<string[]>(['moon-gpt'])
  const [minimizedWindows, setMinimizedWindows] = useState<Record<string, boolean>>({})
  const [maximizedWindows, setMaximizedWindows] = useState<Record<string, boolean>>({})
  const [focusedWindowId, setFocusedWindowId] = useState<string | null>('moon-gpt')
  const [allAppsOpen, setAllAppsOpen] = useState(false)
  const [lastLaunch, setLastLaunch] = useState<AppLaunch | null>(null)

  useEffect(() => {
    applyColorTheme(themeId)
  }, [themeId])

  useEffect(() => {
    if (!isBooting) return
    const timer = window.setTimeout(() => {
      setIsBooting(false)
      sessionStorage.setItem('ub-booted', 'true')
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [isBooting])

  useEffect(() => {
    if (authMode !== 'admin' || !adminToken) return
    api.api.auth.me
      .$get({}, { headers: { Authorization: `Bearer ${adminToken}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && !data.isAdmin) logout()
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    api.api.profile
      .$get()
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.profile) return
        setProfile((prev) => ({
          ...prev,
          fullName: data.profile!.fullName,
          role: data.profile!.role,
          location: data.profile!.location,
          email: data.profile!.email,
          phone: data.profile!.phone,
          githubUrl: data.profile!.githubUrl,
          linkedinUrl: data.profile!.linkedinUrl,
          codeforcesUrl: data.profile!.codeforcesUrl,
          bio: data.profile!.bio.length > 0 ? data.profile!.bio : prev.bio,
        }))
      })
      .catch(() => {})

    api.api.desktop.layout
      .$get()
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.positions) {
          setIconPositions(data.positions)
        }
      })
      .catch(() => {})
  }, [])

  function loginAsGuest() {
    setAuthMode('guest')
    setAdminToken(null)
    sessionStorage.setItem('ub-auth-mode', 'guest')
    sessionStorage.removeItem('ub-admin-token')
    playSound('login', volume)
    openApp('moon-gpt')
    window.setTimeout(() => {
      notify({
        title: `Welcome, Guest`,
        body: `You are on ${PROFILE.firstName}'s desktop. Open apps from the Dock, double-click desktop icons, or press Ctrl+Alt+T for a terminal.`,
        icon: PROFILE.avatarUrl,
        sound: false,
      })
    }, 600)
  }

  async function loginAsAdmin(password: string) {
    try {
      const res = await api.api.auth.login.$post({ json: { password } })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        playSound('error', volume)
        return { ok: false, error: body?.error ?? 'Invalid admin password' }
      }
      const data = await res.json()
      setAdminToken(data.token)
      setAuthMode('admin')
      sessionStorage.setItem('ub-auth-mode', 'admin')
      sessionStorage.setItem('ub-admin-token', data.token)
      playSound('login', volume)
      openApp('moon-gpt')
      window.setTimeout(() => {
        notify({
          title: 'Logged in as Administrator',
          body: 'Admin Studio is available from the top bar. Changes are saved to PostgreSQL.',
          icon: '/themes/Yaru/apps/admin.svg',
          sound: false,
        })
      }, 600)
      return { ok: true }
    } catch {
      playSound('error', volume)
      return { ok: false, error: 'Could not reach the Hono API server' }
    }
  }

  function logout() {
    playSound('logout', volume)
    setAuthMode('unauthenticated')
    setAdminToken(null)
    sessionStorage.removeItem('ub-auth-mode')
    sessionStorage.removeItem('ub-admin-token')
    setNotifications([])
  }

  function setProfileData(next: Partial<ProfileConfig>) {
    setProfile((prev) => ({ ...prev, ...next }))
  }

  function bumpProjectsVersion() {
    setProjectsVersion((v) => v + 1)
  }

  function persistLayout(nextPositions: Record<string, IconPosition>) {
    if (authMode !== 'admin' || !adminToken) return
    void api.api.desktop.layout
      .$put(
        { json: { positions: nextPositions } },
        { headers: { Authorization: `Bearer ${adminToken}` } },
      )
      .catch(() => {})
  }

  function updateIconPosition(id: string, pos: IconPosition) {
    setIconPositions((prev) => {
      const next = { ...prev, [id]: pos }
      persistLayout(next)
      return next
    })
  }

  function resetIconPositions() {
    setIconPositions({})
    persistLayout({})
  }

  function setWallpaper(id: string) {
    setWallpaperState(id)
    localStorage.setItem('ub-wallpaper', id)
  }

  function setThemeId(id: string) {
    setThemeIdState(id)
    localStorage.setItem('ub-theme', id)
  }

  function openApp(id: string, params: Record<string, unknown> = {}) {
    setAllAppsOpen(false)
    setOpenWindows((prev) => (prev.includes(id) ? prev : [...prev, id]))
    setMinimizedWindows((prev) => ({ ...prev, [id]: false }))
    setFocusedWindowId(id)
    setLastLaunch((prev) => ({ id, params, nonce: (prev?.nonce ?? 0) + 1 }))
    playSound('open', volume)
    void api.api.analytics.event
      .$post({ json: { eventType: 'app_open', target: id } })
      .catch(() => {})
  }

  const setViewMode = useCallback((mode: ViewMode) => {
    setViewModeState(mode)
    sessionStorage.setItem('ub-view-mode', mode)
  }, [])

  const setWindowMaximized = useCallback((id: string, maximized: boolean) => {
    setMaximizedWindows((prev) => {
      if (Boolean(prev[id]) === maximized) return prev
      return { ...prev, [id]: maximized }
    })
  }, [])

  const hasMaximizedWindow = openWindows.some(
    (id) => Boolean(maximizedWindows[id]) && !minimizedWindows[id],
  )

  function closeApp(id: string) {
    setOpenWindows((prev) => {
      const next = prev.filter((item) => item !== id)
      setFocusedWindowId((curr) => (curr === id ? (next[next.length - 1] ?? null) : curr))
      return next
    })
    setMinimizedWindows((prev) => ({ ...prev, [id]: false }))
    setMaximizedWindows((prev) => ({ ...prev, [id]: false }))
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

  /** Create a folder on the desktop (~/Desktop) inside the shared virtual filesystem. */
  function addFolder(name: string) {
    const trimmed = name.trim().replace(/[\\/:*?"<>|]/g, '')
    if (!trimmed) return { ok: false, error: 'Please enter a folder name.' }
    return mutateShell((shell) => makeDirectory(shell, [...HOME_PARTS, 'Desktop', trimmed]))
  }

  function setVolume(value: number) {
    const next = Math.max(0, Math.min(100, value))
    setVolumeState(next)
    writeStorage('ub-volume', String(next))
  }

  function setBrightness(value: number) {
    const next = Math.max(45, Math.min(100, value))
    setBrightnessState(next)
    writeStorage('ub-brightness', String(next))
  }

  function setSoundsEnabled(value: boolean) {
    setSoundsEnabledState(value)
    persistSoundEnabled(value)
    if (value) playSound('notify', volume)
  }

  function setDnd(value: boolean) {
    setDndState(value)
    writeStorage('ub-dnd', value ? '1' : '0')
  }

  /** Queue a notification. It is always recorded in the message tray; toasts and
   *  sounds are suppressed while Do Not Disturb is on. */
  function notify(input: NotifyInput) {
    const notification: AppNotification = {
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: input.title,
      body: input.body,
      icon: input.icon,
      timestamp: Date.now(),
    }
    setNotifications((prev) => [notification, ...prev].slice(0, 50))
    if (!dnd && input.sound !== false) {
      playSound(input.sound ?? 'notify', volume)
    }
  }

  function dismissNotification(id: string) {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }

  function clearNotifications() {
    setNotifications([])
  }

  function shutDown() {
    playSound('logout', volume)
    setIsShutDown(true)
  }

  function powerOn() {
    setIsShutDown(false)
    setIsBooting(true)
  }

  return (
    <DesktopContext.Provider
      value={{
        authMode,
        adminToken,
        viewMode,
        setViewMode,
        loginAsGuest,
        loginAsAdmin,
        logout,
        profile,
        setProfileData,
        projectsVersion,
        bumpProjectsVersion,
        iconPositions,
        updateIconPosition,
        resetIconPositions,
        wallpaper,
        setWallpaper,
        themeId,
        setThemeId,
        brightness,
        setBrightness,
        volume,
        setVolume,
        soundsEnabled,
        setSoundsEnabled,
        notifications,
        notify,
        dismissNotification,
        clearNotifications,
        dnd,
        setDnd,
        isBooting,
        isShutDown,
        shutDown,
        powerOn,
        openWindows,
        minimizedWindows,
        maximizedWindows,
        hasMaximizedWindow,
        setWindowMaximized,
        focusedWindowId,
        allAppsOpen,
        setAllAppsOpen,
        lastLaunch,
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
