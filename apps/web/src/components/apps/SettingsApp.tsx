import { PROFILE } from '@/config/profile'
import { useDesktop } from '@/state/desktop-store'

export function SettingsApp() {
  const { wallpaper, setWallpaper } = useDesktop()
  const activeWallpaper = PROFILE.wallpapers.find((w) => w.id === wallpaper) ?? PROFILE.wallpapers[0]

  return (
    <div className="flex h-full w-full flex-col bg-ub-cool-grey p-5 text-foreground">
      <div className="mx-auto w-full max-w-2xl space-y-5">
        <div>
          <h2 className="text-base font-semibold">Background</h2>
          <p className="text-xs text-muted-foreground">Choose your Ubuntu desktop wallpaper.</p>
        </div>

        <div
          className="mx-auto h-44 w-full max-w-md rounded-lg border border-white/15 bg-cover bg-center shadow-lg"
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
                className={`group overflow-hidden rounded-md border-2 transition cursor-pointer ${
                  selected ? 'border-ub-orange' : 'border-transparent hover:border-white/40'
                }`}
              >
                <img
                  src={item.src}
                  alt={item.label}
                  className="h-20 w-full object-cover transition group-hover:scale-105"
                />
                <div className="bg-black/40 py-1 text-center text-[11px]">{item.label}</div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
