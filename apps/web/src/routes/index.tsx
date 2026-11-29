import { useEffect, useState, type FormEvent, type MouseEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { AllAppsOverlay } from '@/components/ubuntu/AllAppsOverlay'
import { BootScreen } from '@/components/ubuntu/BootScreen'
import { DesktopContextMenu } from '@/components/ubuntu/DesktopContextMenu'
import { DesktopWindow } from '@/components/ubuntu/DesktopWindow'
import { Dock } from '@/components/ubuntu/Dock'
import { TopBar } from '@/components/ubuntu/TopBar'
import { APPS, type AppDefinition } from '@/config/apps'
import { PROFILE } from '@/config/profile'
import { useDesktop } from '@/state/desktop-store'

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { app?: string } =>
    typeof search.app === 'string' ? { app: search.app } : {},
  component: DesktopPage,
})

function DesktopPage() {
  const { app: initialApp } = Route.useSearch()
  const { wallpaper, brightness, openWindows, customFolders, openApp, addFolder } = useDesktop()
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const [folderModalOpen, setFolderModalOpen] = useState(false)
  const [folderName, setFolderName] = useState('')

  useEffect(() => {
    if (initialApp && APPS.some((a) => a.id === initialApp && !a.externalUrl)) {
      openApp(initialApp)
    }
  }, [initialApp])

  const activeWallpaper = PROFILE.wallpapers.find((w) => w.id === wallpaper) ?? PROFILE.wallpapers[1]
  const desktopApps = APPS.filter((app) => app.desktopShortcut)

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
    addFolder(folderName)
    setFolderName('')
    setFolderModalOpen(false)
  }

  return (
    <div
      style={{ filter: `brightness(${brightness}%)` }}
      onClick={() => setContextMenu(null)}
      onContextMenu={handleContextMenu}
      className="relative h-full w-full overflow-hidden select-none"
    >
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-300"
        style={{ backgroundImage: `url(${activeWallpaper.src})` }}
      />

      <TopBar />

      <div className="relative z-10 flex h-full w-full flex-col flex-wrap content-start gap-2 pt-10 pl-4 pr-4 pb-24">
        {desktopApps.map((app) => (
          <motion.button
            key={app.id}
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 400, damping: 24 }}
            onDoubleClick={() => handleShortcutLaunch(app)}
            className="flex w-20 flex-col items-center gap-1 rounded-lg p-2 text-center transition-colors hover:bg-white/15 focus:bg-ub-orange/40 focus:outline-none cursor-pointer"
          >
            <img src={app.icon} alt={app.title} className="size-11 object-contain drop-shadow" />
            <span className="line-clamp-2 text-[11px] font-medium text-white drop-shadow">
              {app.title}
            </span>
          </motion.button>
        ))}

        {customFolders.map((folder) => (
          <motion.div
            key={folder.id}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            className="flex w-20 flex-col items-center gap-1 rounded-lg p-2 text-center hover:bg-white/15"
          >
            <img
              src="/themes/Yaru/system/folder.png"
              alt={folder.name}
              className="size-11 object-contain drop-shadow"
            />
            <span className="line-clamp-2 text-[11px] font-medium text-white drop-shadow">
              {folder.name}
            </span>
          </motion.div>
        ))}
      </div>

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
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="Folder name"
                autoFocus
                className="mt-3 w-full rounded border border-white/20 bg-ub-grey px-3 py-1.5 text-sm text-foreground focus:border-ub-orange focus:outline-none"
              />
              <div className="mt-4 flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setFolderModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Create
                </Button>
              </div>
            </motion.form>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <BootScreen />
    </div>
  )
}
