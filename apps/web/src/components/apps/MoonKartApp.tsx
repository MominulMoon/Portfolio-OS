import { useRef, useState } from 'react'
import { ExternalLink, Maximize2, RotateCcw } from 'lucide-react'

export function MoonKartApp() {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [reloadKey, setReloadKey] = useState(0)

  function focusGame() {
    iframeRef.current?.contentWindow?.focus()
  }

  function handleFullscreen() {
    const el = iframeRef.current
    if (!el) return
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void el.requestFullscreen?.()
    }
    focusGame()
  }

  return (
    <div className="flex h-full w-full flex-col bg-[#0b0f19] text-white select-none">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#141824] px-3 py-1.5 text-[11px] text-white/80">
        <div className="flex items-center gap-2">
          <img src="/themes/Yaru/apps/moon-kart.svg" alt="Kart Royale" className="size-4" />
          <span className="font-semibold text-white">Kart Royale</span>
          <span className="hidden sm:inline text-white/50">
            · Click viewport for keyboard controls
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            title="Restart Game"
            className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="size-3.5" />
            <span className="hidden sm:inline">Restart</span>
          </button>
          <button
            type="button"
            onClick={handleFullscreen}
            title="Fullscreen"
            className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-white/10 cursor-pointer"
          >
            <Maximize2 className="size-3.5" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>
          <a
            href="https://github.com/ryancampbell/kart-royale"
            target="_blank"
            rel="noreferrer"
            title="Kart Royale on GitHub"
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="size-3.5" />
          </a>
        </div>
      </div>

      <iframe
        key={reloadKey}
        ref={iframeRef}
        src="/games/kart-royale/index.html"
        title="Kart Royale"
        onLoad={focusGame}
        allow="autoplay; fullscreen; gamepad"
        className="flex-1 w-full border-0 bg-black"
      />
    </div>
  )
}
