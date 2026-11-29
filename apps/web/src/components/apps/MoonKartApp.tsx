import { useEffect, useRef, useState } from 'react'
import { Flag, RotateCcw, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  createInitialGameState,
  renderMoonKart,
  stepGame,
  useKartItem,
  type GameState,
  type KartInput,
  type RaceHud,
} from '@/components/apps/moon-kart-engine'

const BEST_TIME_KEY = 'ub-moon-kart-best-ms'

function formatTime(ms: number) {
  const totalSec = ms / 1000
  const mins = Math.floor(totalSec / 60)
  const secs = Math.floor(totalSec % 60)
  const tenths = Math.floor((ms % 1000) / 100)
  return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`
}

function ordinal(n: number) {
  if (n === 1) return '1st'
  if (n === 2) return '2nd'
  if (n === 3) return '3rd'
  return `${n}th`
}

export function MoonKartApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<GameState>(createInitialGameState())
  const inputRef = useRef<KartInput>({ up: false, down: false, left: false, right: false })

  const [started, setStarted] = useState(false)
  const [bestMs, setBestMs] = useState<number | null>(() => {
    const raw = localStorage.getItem(BEST_TIME_KEY)
    return raw ? Number(raw) : null
  })
  const [hud, setHud] = useState<RaceHud>({
    speedKmh: 0,
    lap: 1,
    totalLaps: 3,
    position: 4,
    coins: 0,
    item: null,
    elapsedMs: 0,
    finished: false,
    boostActive: false,
    notice: '',
  })

  function restartRace() {
    stateRef.current = createInitialGameState()
    setStarted(true)
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') inputRef.current.up = true
      if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') inputRef.current.down = true
      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') inputRef.current.left = true
      if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') inputRef.current.right = true
      if (event.code === 'Space') {
        event.preventDefault()
        useKartItem(stateRef.current)
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') inputRef.current.up = false
      if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') inputRef.current.down = false
      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') inputRef.current.left = false
      if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') inputRef.current.right = false
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  useEffect(() => {
    let rafId = 0
    let lastTime = performance.now()
    let hudTick = 0

    function frame(now: number) {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (canvas && ctx) {
        if (started) {
          const nextHud = stepGame(stateRef.current, inputRef.current, dt)
          if (nextHud.finished) {
            setBestMs((prev) => {
              if (prev === null || nextHud.elapsedMs < prev) {
                localStorage.setItem(BEST_TIME_KEY, String(Math.round(nextHud.elapsedMs)))
                return Math.round(nextHud.elapsedMs)
              }
              return prev
            })
          }
          hudTick += dt
          if (hudTick >= 0.08 || nextHud.finished) {
            hudTick = 0
            setHud(nextHud)
          }
        }
        renderMoonKart(ctx, stateRef.current, canvas.width, canvas.height)
      }
      rafId = requestAnimationFrame(frame)
    }

    rafId = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(rafId)
  }, [started])

  return (
    <div className="relative flex h-full w-full flex-col bg-[#0f172a] text-white select-none">
      {/* Top Race HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/50 px-4 py-2 font-mono text-xs">
        <div className="flex items-center gap-4">
          <span className="font-bold text-amber-300">{ordinal(hud.position)} / 4</span>
          <span>
            LAP {hud.lap}/{hud.totalLaps}
          </span>
          <span className="text-sky-300">{hud.speedKmh} km/h</span>
          <span className="text-yellow-300">Coins: {hud.coins}</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[11px]">
            Item: {hud.item ? hud.item.toUpperCase() : 'NONE'}
          </span>
          <span>{formatTime(hud.elapsedMs)}</span>
          <button
            type="button"
            onClick={restartRace}
            className="rounded p-1 hover:bg-white/15 cursor-pointer"
            title="Restart Race"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Canvas viewport */}
      <div className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} width={760} height={420} className="h-full w-full object-cover" />

        {hud.notice && started && !hud.finished ? (
          <div className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-4 py-1 text-sm font-bold tracking-wider text-amber-300 backdrop-blur">
            {hud.notice}
          </div>
        ) : null}

        {!started ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 p-6 text-center backdrop-blur-sm">
            <img src="/themes/Yaru/apps/moon-kart.svg" alt="Moon Kart" className="size-16" />
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white">MOON KART</h1>
            <p className="mt-1 max-w-sm text-xs text-white/75">
              Race 3 laps against Tux, Octocat, and Ferris. Hit rainbow ? boxes for Turbo Mushrooms,
              Green Shells, and Bananas.
            </p>
            <div className="mt-4 rounded-lg border border-white/15 bg-black/40 px-4 py-2 font-mono text-[11px] text-white/80">
              W/A/S/D or Arrows to Drive · Space to Use Item
            </div>
            {bestMs ? (
              <p className="mt-2 inline-flex items-center gap-1 text-xs text-amber-300">
                <Trophy className="size-3.5" /> Best Time: {formatTime(bestMs)}
              </p>
            ) : null}
            <Button onClick={restartRace} className="mt-5 gap-2">
              <Flag className="size-4" />
              Start Race
            </Button>
          </div>
        ) : null}

        {hud.finished ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 p-6 text-center backdrop-blur-sm">
            <Trophy className="size-12 text-amber-400" />
            <h2 className="mt-2 text-2xl font-bold">Finished {ordinal(hud.position)}!</h2>
            <p className="mt-1 font-mono text-sm text-white/85">
              Time: {formatTime(hud.elapsedMs)} · Coins: {hud.coins}
            </p>
            {bestMs ? (
              <p className="mt-1 font-mono text-xs text-amber-300">
                Best Time: {formatTime(bestMs)}
              </p>
            ) : null}
            <Button onClick={restartRace} className="mt-5 gap-2">
              <RotateCcw className="size-4" />
              Race Again
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
