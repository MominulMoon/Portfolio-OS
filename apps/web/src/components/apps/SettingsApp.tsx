import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Image, Info, Palette, RotateCcw } from 'lucide-react'
import { SystemInfoSection } from '@/components/apps/SystemInfoSection'
import { Button } from '@/components/ui/button'
import { PROFILE } from '@/config/profile'
import { COLOR_THEMES } from '@/config/themes'
import { resetShell } from '@/lib/vfs'
import { useDesktop } from '@/state/desktop-store'

type SettingsTab = 'background' | 'appearance' | 'system'

export function SettingsApp() {
  const { wallpaper, setWallpaper, themeId, setThemeId, soundsEnabled, setSoundsEnabled } =
    useDesktop()
  const [tab, setTab] = useState<SettingsTab>('background')

  const activeWallpaper =
    PROFILE.wallpapers.find((w) => w.id === wallpaper) ?? PROFILE.wallpapers[0]

  return (
    <div className="flex h-full w-full flex-col sm:flex-row bg-ub-cool-grey text-foreground">
      <nav className="flex sm:w-44 shrink-0 flex-row sm:flex-col border-b sm:border-b-0 sm:border-r border-white/10 bg-black/25 p-2 gap-1">
        <button
          type="button"
          onClick={() => setTab('background')}
          className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
            tab === 'background'
              ? 'text-white'
              : 'text-foreground/75 hover:bg-white/5 hover:text-white'
          }`}
        >
          {tab === 'background' ? (
            <motion.span
              layoutId="settings-active-tab"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-lg bg-ub-orange"
            />
          ) : null}
          <Image className="relative z-10 size-4" />
          <span className="relative z-10">Background</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('appearance')}
          className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
            tab === 'appearance'
              ? 'text-white'
              : 'text-foreground/75 hover:bg-white/5 hover:text-white'
          }`}
        >
          {tab === 'appearance' ? (
            <motion.span
              layoutId="settings-active-tab"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-lg bg-ub-orange"
            />
          ) : null}
          <Palette className="relative z-10 size-4" />
          <span className="relative z-10">Appearance</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('system')}
          className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
            tab === 'system' ? 'text-white' : 'text-foreground/75 hover:bg-white/5 hover:text-white'
          }`}
        >
          {tab === 'system' ? (
            <motion.span
              layoutId="settings-active-tab"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-lg bg-ub-orange"
            />
          ) : null}
          <Info className="relative z-10 size-4" />
          <span className="relative z-10">System</span>
        </button>
      </nav>

      <div className="window-scroll flex-1 overflow-y-auto p-6">
        <AnimatePresence mode="wait">
          {tab === 'background' ? (
            <motion.div
              key="background"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="mx-auto w-full max-w-2xl space-y-5"
            >
              <div>
                <h2 className="text-base font-semibold text-white">Background</h2>
                <p className="text-xs text-muted-foreground">
                  Choose your Ubuntu desktop wallpaper.
                </p>
              </div>

              <div
                className="mx-auto h-44 w-full max-w-md rounded-xl border border-white/15 bg-cover bg-center shadow-lg"
                style={{ backgroundImage: `url(${activeWallpaper.src})` }}
              />

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {PROFILE.wallpapers.map((item) => {
                  const selected = item.id === wallpaper
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setWallpaper(item.id)}
                      className={`group overflow-hidden rounded-lg border-2 transition cursor-pointer ${
                        selected ? 'border-ub-orange' : 'border-transparent hover:border-white/40'
                      }`}
                    >
                      <img
                        src={item.src}
                        alt={item.label}
                        className="h-20 w-full object-cover transition group-hover:scale-105"
                      />
                      <div className="bg-black/45 py-1 text-center text-[11px]">{item.label}</div>
                    </button>
                  )
                })}
              </div>
            </motion.div>
          ) : tab === 'appearance' ? (
            <motion.div
              key="appearance"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="mx-auto w-full max-w-2xl space-y-5"
            >
              <div>
                <h2 className="text-base font-semibold text-white">Color Themes</h2>
                <p className="text-xs text-muted-foreground">
                  Change the accent color and window surface theme across the OS.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {COLOR_THEMES.map((theme) => {
                  const selected = theme.id === themeId
                  return (
                    <motion.button
                      key={theme.id}
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setThemeId(theme.id)}
                      className={`flex items-start gap-3.5 rounded-xl border p-3.5 text-left transition cursor-pointer ${
                        selected
                          ? 'border-ub-orange bg-white/10 shadow-md'
                          : 'border-white/10 bg-black/20 hover:border-white/25 hover:bg-white/5'
                      }`}
                    >
                      <div
                        className="relative flex size-11 shrink-0 items-center justify-center rounded-lg border border-white/20 shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${theme.titlebar} 45%, ${theme.accent} 100%)`,
                        }}
                      >
                        {selected ? <Check className="size-5 text-white drop-shadow" /> : null}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">{theme.name}</span>
                          <div className="flex items-center gap-1">
                            <span
                              className="size-3 rounded-full border border-white/25"
                              style={{ backgroundColor: theme.accent }}
                            />
                            <span
                              className="size-3 rounded-full border border-white/25"
                              style={{ backgroundColor: theme.surface }}
                            />
                          </div>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{theme.description}</p>
                      </div>
                    </motion.button>
                  )
                })}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/20 px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">System sounds</h3>
                  <p className="text-xs text-muted-foreground">
                    Login chime, app launch blips and notification alerts. Volume follows the
                    top-bar slider.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundsEnabled}
                  onClick={() => setSoundsEnabled(!soundsEnabled)}
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${
                    soundsEnabled ? 'bg-ub-orange' : 'bg-white/20'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform ${
                      soundsEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="system"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              <SystemInfoSection />

              <div className="mx-auto mt-5 flex w-full max-w-2xl flex-col gap-3 rounded-xl border border-white/10 bg-black/20 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">Virtual file system</h3>
                  <p className="text-xs text-muted-foreground">
                    Files, folders and Trash items you create in Terminal / Files are stored in this
                    browser. Resetting restores the original {PROFILE.firstName} home folder.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="shrink-0 gap-1.5"
                  onClick={() => resetShell()}
                >
                  <RotateCcw className="size-3.5" />
                  Reset files
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
