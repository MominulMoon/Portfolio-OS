import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { AllAppsOverlay } from '@/components/ubuntu/AllAppsOverlay'
import { BootScreen } from '@/components/ubuntu/BootScreen'
import { ClassicPortfolioView } from '@/components/ubuntu/ClassicPortfolioView'
import { DesktopContextMenu } from '@/components/ubuntu/DesktopContextMenu'
import { DesktopIcon } from '@/components/ubuntu/DesktopIcon'
import { DesktopWindow } from '@/components/ubuntu/DesktopWindow'
import { Dock } from '@/components/ubuntu/Dock'
import { LoginScreen } from '@/components/ubuntu/LoginScreen'
import { MobileShell } from '@/components/ubuntu/MobileShell'
import { NotificationToasts } from '@/components/ubuntu/NotificationToasts'
import { TopBar } from '@/components/ubuntu/TopBar'
import { WindowSwitcher } from '@/components/ubuntu/WindowSwitcher'
import { APPS, type AppDefinition } from '@/config/apps'
import { PROFILE } from '@/config/profile'
import { getNode, HOME_PARTS, useShell } from '@/lib/vfs'
import { useDesktop } from '@/state/desktop-store'

export const Route = createFileRoute('/')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { app?: string; tab?: string; view?: 'classic' | 'desktop' } => ({
    ...(typeof search.app === 'string' ? { app: search.app } : {}),
    ...(typeof search.tab === 'string' ? { tab: search.tab } : {}),
    ...(search.view === 'classic' || search.view === 'desktop' ? { view: search.view } : {}),
  }),
  component: DesktopPage,
})

function getDefaultIconPosition(index: number) {
  const maxRows = 6
  const col = Math.floor(index / maxRows)
  const row = index % maxRows
  return { x: 16 + col * 92, y: 40 + row * 94 }
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  )

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const onChange = () => setIsMobile(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return isMobile
}

function DesktopPage() {
  const { app: initialApp, tab: initialTab, view: initialView } = Route.useSearch()
  const navigate = Route.useNavigate()
  const isMobile = useIsMobile()
  const {
    authMode,
    viewMode,
    setViewMode,
    wallpaper,
    brightness,
    openWindows,
    focusedWindowId,
    iconPositions,
    updateIconPosition,
    openApp,
    focusApp,
    setAllAppsOpen,
    addFolder,
  } = useDesktop()
  const shell = useShell()
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const [folderModalOpen, setFolderModalOpen] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [folderError, setFolderError] = useState('')
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [switcherIndex, setSwitcherIndex] = useState(0)

  const openAppDefs = useMemo(
    () =>
      openWindows
        .map((id) => APPS.find((item) => item.id === id))
        .filter((item): item is AppDefinition => Boolean(item)),
    [openWindows],
  )

  // Folders on the desktop live in ~/Desktop inside the shared virtual filesystem,
  // so the same folder is visible from the Terminal (`ls ~/Desktop`) and the Files app.
  const desktopFolders = useMemo(() => {
    const desktop = getNode(shell.root, [...HOME_PARTS, 'Desktop'])
    if (desktop?.type !== 'dir') return []
    return Object.entries(desktop.children)
      .filter(([, node]) => node.type === 'dir')
      .map(([name]) => name)
      .sort((a, b) => a.localeCompare(b))
  }, [shell.root])

  // Deep link (?app=about&tab=projects): open the app only if it is not already open,
  // so focusing a window (which updates the URL) never re-launches it.
  const openWindowsRef = useRef(openWindows)
  openWindowsRef.current = openWindows
  useEffect(() => {
    if (!initialApp) return
    if (!APPS.some((a) => a.id === initialApp && a.component)) return
    if (openWindowsRef.current.includes(initialApp)) return
    openApp(initialApp, initialTab ? { tab: initialTab } : {})
  }, [initialApp, initialTab])

  useEffect(() => {
    if (initialView === 'classic' || initialView === 'desktop') {
      setViewMode(initialView)
    }
  }, [initialView, setViewMode])

  // Keep the address bar shareable: it always points at the focused window (or classic view).
  useEffect(() => {
    if (viewMode === 'classic') {
      if (initialView !== 'classic') {
        void navigate({ to: '/', search: { view: 'classic' }, replace: true })
      }
      return
    }
    if (authMode === 'unauthenticated') {
      if (initialView === 'classic') {
        void navigate({ to: '/', search: {}, replace: true })
      }
      return
    }
    const target = focusedWindowId && openWindows.includes(focusedWindowId) ? focusedWindowId : ''
    if (target === (initialApp ?? '') && initialView !== 'classic') return
    void navigate({ to: '/', search: target ? { app: target } : {}, replace: true })
  }, [focusedWindowId, openWindows, initialApp, initialView, viewMode, authMode, navigate])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (authMode === 'unauthenticated') return

      if (event.ctrlKey && event.altKey && event.key.toLowerCase() === 't') {
        event.preventDefault()
        openApp('terminal')
        return
      }

      if (event.key === 'Escape') {
        setAllAppsOpen(false)
        setContextMenu(null)
        setFolderModalOpen(false)
        setSwitcherOpen(false)
        return
      }

      if (
        ((event.altKey && event.key === 'Tab') || (event.ctrlKey && event.key === '\\')) &&
        openAppDefs.length > 0
      ) {
        event.preventDefault()
        setSwitcherOpen(true)
        setSwitcherIndex((prev) => (prev + 1) % openAppDefs.length)
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (switcherOpen && (event.key === 'Alt' || event.key === 'Control')) {
        const chosen = openAppDefs[switcherIndex]
        if (chosen) focusApp(chosen.id)
        setSwitcherOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [authMode, openAppDefs, switcherOpen, switcherIndex])

  const activeWallpaper =
    PROFILE.wallpapers.find((w) => w.id === wallpaper) ?? PROFILE.wallpapers[1]
  const desktopApps = APPS.filter(
    (app) => app.desktopShortcut && (!app.adminOnly || authMode === 'admin'),
  )
  const canDragIcons = authMode === 'admin'

  function handleContextMenu(event: MouseEvent<HTMLDivElement>) {
    event.preventDefault()
    const menuWidth = 216
    const menuHeight = 180
    const x = Math.min(event.clientX, window.innerWidth - menuWidth)
    const y = Math.min(event.clientY, window.innerHeight - menuHeight)
    setContextMenu({ x, y })
  }

  function handleShortcutLaunch(app: AppDefinition) {
    if (app.externalUrl) {
      window.open(app.externalUrl, '_blank', 'noopener,noreferrer')
    } else {
      openApp(app.id)
    }
  }

  function handleCreateFolder(event: FormEvent) {
    event.preventDefault()
    const result = addFolder(folderName)
    if (!result.ok) {
      setFolderError(result.error ?? 'Could not create the folder.')
      return
    }
    setFolderName('')
    setFolderError('')
    setFolderModalOpen(false)
  }

  const brightnessOverlay =
    brightness < 100 ? (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[9999] bg-black transition-opacity duration-150"
        style={{ opacity: Math.max(0, Math.min(0.75, (100 - brightness) / 100)) }}
      />
    ) : null

  if (viewMode === 'classic') {
    return (
      <div className="relative h-full w-full">
        <ClassicPortfolioView />
        <NotificationToasts />
        {brightnessOverlay}
      </div>
    )
  }

  if (isMobile) {
    return (
      <div className="relative h-full w-full">
        <MobileShell apps={APPS} wallpaperSrc={activeWallpaper.src} />
        <AnimatePresence>
          <LoginScreen />
        </AnimatePresence>
        <BootScreen />
        <NotificationToasts />
        {brightnessOverlay}
      </div>
    )
  }

  return (
    <div
      onClick={() => setContextMenu(null)}
      onContextMenu={handleContextMenu}
      // No `select-none` here on purpose: text inside app windows (emails, project
      // summaries, terminal output) must stay selectable and copyable.
      // `overflow-clip` (not `overflow-hidden`) prevents scrollIntoView/focus from
      // ever scrolling the desktop frame when the Dock hides off-screen.
      className="relative h-full w-full overflow-clip"
    >
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-300"
        style={{ backgroundImage: `url(${activeWallpaper.src})` }}
      />

      <TopBar />

      {desktopApps.map((app, index) => (
        <DesktopIcon
          key={app.id}
          id={app.id}
          title={app.title}
          icon={app.icon}
          position={iconPositions[app.id] ?? getDefaultIconPosition(index)}
          draggable={canDragIcons}
          onMoveEnd={updateIconPosition}
          onLaunch={() => handleShortcutLaunch(app)}
        />
      ))}

      {desktopFolders.map((name, idx) => (
        <DesktopIcon
          key={`folder:${name}`}
          id={`folder:${name}`}
          title={name}
          icon="/themes/Yaru/system/folder.png"
          position={
            iconPositions[`folder:${name}`] ?? getDefaultIconPosition(desktopApps.length + idx)
          }
          draggable={canDragIcons}
          onMoveEnd={updateIconPosition}
          onLaunch={() =>
            openApp('files', { path: `/${[...HOME_PARTS, 'Desktop', name].join('/')}` })
          }
        />
      ))}

      <AnimatePresence>
        {openWindows.map((id, index) => {
          const app = APPS.find((item) => item.id === id)
          if (!app?.component) return null
          const AppComponent = app.component
          return (
            <DesktopWindow
              key={app.id}
              id={app.id}
              title={app.title}
              zIndex={20 + index}
              initialIndex={index}
            >
              <AppComponent />
            </DesktopWindow>
          )
        })}
      </AnimatePresence>

      <Dock apps={APPS} />
      <AllAppsOverlay apps={APPS} />

      <WindowSwitcher
        open={switcherOpen}
        apps={openAppDefs}
        selectedIndex={switcherIndex}
        onSelect={(id) => {
          focusApp(id)
          setSwitcherOpen(false)
        }}
      />

      <DesktopContextMenu
        position={contextMenu}
        onClose={() => setContextMenu(null)}
        onRequestNewFolder={() => setFolderModalOpen(true)}
      />

      <AnimatePresence>
        {folderModalOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFolderModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 8 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleCreateFolder}
              className="w-80 rounded-xl border border-white/15 bg-ub-cool-grey/95 p-4 shadow-2xl backdrop-blur-xl"
            >
              <h3 className="text-sm font-semibold">New Folder</h3>
              <input
                type="text"
                value={folderName}
                onChange={(e) => {
                  setFolderName(e.target.value)
                  setFolderError('')
                }}
                placeholder="Folder name"
                autoFocus
                maxLength={40}
                className="mt-3 w-full rounded border border-white/20 bg-ub-grey px-3 py-1.5 text-sm text-foreground focus:border-ub-orange focus:outline-none"
              />
              {folderError ? <p className="mt-2 text-xs text-red-400">{folderError}</p> : null}
              <div className="mt-4 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFolderModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={!folderName.trim()}>
                  Create
                </Button>
              </div>
            </motion.form>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        <LoginScreen />
      </AnimatePresence>

      <BootScreen />

      <NotificationToasts />
      {brightnessOverlay}
    </div>
  )
}
