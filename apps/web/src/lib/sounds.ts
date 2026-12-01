/**
 * Tiny synthesised system sounds (no audio assets).
 *
 * The AudioContext is created lazily on the first user gesture (login / click),
 * which keeps us inside browser autoplay rules.
 */

export type SoundKind = 'login' | 'logout' | 'open' | 'notify' | 'error' | 'trash' | 'success'

const STORAGE_KEY = 'ub-sounds'

interface Note {
  freq: number
  start: number
  duration: number
  type?: OscillatorType
  peak?: number
}

const PATTERNS: Record<SoundKind, Note[]> = {
  // Soft three-note chime (C5 E5 G5) — the "welcome" sound.
  login: [
    { freq: 523.25, start: 0, duration: 0.45, peak: 0.16 },
    { freq: 659.25, start: 0.13, duration: 0.45, peak: 0.16 },
    { freq: 783.99, start: 0.26, duration: 0.6, peak: 0.16 },
  ],
  logout: [
    { freq: 392.0, start: 0, duration: 0.3, peak: 0.12 },
    { freq: 329.63, start: 0.14, duration: 0.3, peak: 0.12 },
    { freq: 261.63, start: 0.28, duration: 0.45, peak: 0.12 },
  ],
  open: [{ freq: 880, start: 0, duration: 0.09, type: 'triangle', peak: 0.07 }],
  notify: [
    { freq: 880, start: 0, duration: 0.14, peak: 0.14 },
    { freq: 1174.66, start: 0.11, duration: 0.26, peak: 0.14 },
  ],
  success: [
    { freq: 659.25, start: 0, duration: 0.16, peak: 0.12 },
    { freq: 987.77, start: 0.12, duration: 0.3, peak: 0.12 },
  ],
  error: [
    { freq: 220, start: 0, duration: 0.2, type: 'sawtooth', peak: 0.06 },
    { freq: 196, start: 0.14, duration: 0.26, type: 'sawtooth', peak: 0.06 },
  ],
  trash: [
    { freq: 261.63, start: 0, duration: 0.08, type: 'square', peak: 0.05 },
    { freq: 196, start: 0.07, duration: 0.12, type: 'square', peak: 0.05 },
  ],
}

let context: AudioContext | null = null
let master: GainNode | null = null

function getContext(): AudioContext | null {
  try {
    if (!context) {
      const Ctor = window.AudioContext
      if (!Ctor) return null
      context = new Ctor()
      master = context.createGain()
      master.connect(context.destination)
    }
    if (context.state === 'suspended') void context.resume()
    return context
  } catch {
    return null
  }
}

export function isSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
    // storage unavailable — the toggle still applies for this session
  }
  if (!enabled) {
    context = null
    master = null
  }
}

/** Play a system sound at the given volume (0–100). Safe to call anywhere. */
export function playSound(kind: SoundKind, volume = 75): void {
  if (!isSoundEnabled()) return
  const ctx = getContext()
  if (!ctx || !master) return

  const level = Math.max(0, Math.min(100, volume)) / 100
  master.gain.setValueAtTime(level, ctx.currentTime)
  const t0 = ctx.currentTime + 0.01

  for (const { freq, start, duration, type = 'sine', peak = 0.12 } of PATTERNS[kind]) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0 + start)
    gain.gain.setValueAtTime(0.0001, t0 + start)
    gain.gain.exponentialRampToValueAtTime(peak, t0 + start + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + start + duration)
    osc.connect(gain)
    gain.connect(master)
    osc.start(t0 + start)
    osc.stop(t0 + start + duration + 0.05)
  }
}
