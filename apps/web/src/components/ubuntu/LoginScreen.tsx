import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Eye, EyeOff, FileText, ShieldCheck } from 'lucide-react'
import { useDesktop } from '@/state/desktop-store'

export function LoginScreen() {
  const { authMode, viewMode, setViewMode, profile, loginAsGuest, loginAsAdmin } = useDesktop()
  const [mode, setMode] = useState<'guest' | 'admin'>('guest')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  if (authMode !== 'unauthenticated' || viewMode === 'classic') return null

  const topClock = now.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  async function handleAdminSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    const result = await loginAsAdmin(password)
    setSubmitting(false)
    if (!result.ok) {
      setError(result.error ?? 'Sorry, that did not work. Please try again.')
    } else {
      setPassword('')
      setMode('guest')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-[90] flex flex-col justify-between bg-[#252527] text-white select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 35%, rgba(94, 39, 80, 0.35), rgba(24, 24, 26, 0.98) 70%)',
      }}
    >
      {/* Authentic Ubuntu GDM top bar */}
      <header className="flex h-7 w-full items-center justify-between bg-black/55 px-4 text-xs font-medium text-white/90">
        <div className="w-16" />
        <span>{topClock}</span>
        <div className="flex items-center gap-2.5">
          <img
            src="/themes/Yaru/status/network-wireless-signal-good-symbolic.svg"
            alt="Network"
            className="size-3.5 opacity-90"
          />
          <img
            src="/themes/Yaru/status/audio-volume-medium-symbolic.svg"
            alt="Volume"
            className="size-3.5 opacity-90"
          />
          <img
            src="/themes/Yaru/status/system-shutdown-symbolic.svg"
            alt="Power"
            className="size-3.5 opacity-90"
          />
        </div>
      </header>

      {/* Center Ubuntu GDM user prompt (cardless, clean) */}
      <main className="flex flex-1 flex-col items-center justify-center px-6">
        <AnimatePresence mode="wait">
          {mode === 'guest' ? (
            <motion.div
              key="guest"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col items-center"
            >
              <img
                src={profile.avatarUrl}
                alt={profile.fullName}
                className="size-28 rounded-full border border-white/15 object-cover shadow-2xl"
              />
              <h1 className="mt-4 text-2xl font-normal tracking-tight text-white">
                {profile.fullName}
              </h1>
              <p className="mt-1 text-xs text-white/55">{profile.role}</p>

              <button
                type="button"
                onClick={loginAsGuest}
                className="mt-6 flex items-center gap-2 rounded-full bg-white/12 px-8 py-2.5 text-sm font-medium text-white border border-white/15 shadow-lg transition hover:bg-ub-orange hover:border-ub-orange cursor-pointer"
              >
                <span>Log in as Guest</span>
                <ArrowRight className="size-4" />
              </button>

              <button
                type="button"
                onClick={() => setViewMode('classic')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-4 py-1.5 text-xs font-medium text-white/75 transition hover:border-white/25 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <FileText className="size-3.5 text-ub-orange" />
                <span>Classic / Recruiter View</span>
              </button>
            </motion.div>
          ) : (
            <motion.form
              key="admin"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleAdminSubmit}
              className="flex w-full max-w-xs flex-col items-center"
            >
              <img
                src={profile.avatarUrl}
                alt={profile.fullName}
                className="size-28 rounded-full border border-white/15 object-cover shadow-2xl"
              />
              <h1 className="mt-4 text-2xl font-normal tracking-tight text-white">
                {profile.fullName}
              </h1>
              <p className="mt-0.5 text-xs text-ub-orange">Administrator</p>

              <div className="mt-6 flex w-full items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    autoFocus
                    className="w-full rounded-lg border border-white/20 bg-white/10 py-2 pl-3.5 pr-9 text-sm text-white placeholder:text-white/45 focus:border-ub-orange focus:bg-white/15 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/55 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  aria-label="Unlock"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-ub-orange disabled:opacity-50 cursor-pointer"
                >
                  <ArrowRight className="size-4" />
                </button>
              </div>

              {error ? <p className="mt-3 text-center text-xs text-red-400">{error}</p> : null}

              <button
                type="button"
                onClick={() => {
                  setMode('guest')
                  setError('')
                  setPassword('')
                }}
                className="mt-5 inline-flex items-center gap-1.5 text-xs text-white/60 transition hover:text-white cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Guest login
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Ubuntu logo + bottom-left Admin switch */}
      <footer className="relative flex items-center justify-center pb-7 pt-2">
        <button
          type="button"
          onClick={() => {
            setMode((prev) => (prev === 'guest' ? 'admin' : 'guest'))
            setError('')
          }}
          className="absolute left-6 bottom-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-white/80 transition hover:border-ub-orange hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <ShieldCheck className="size-3.5 text-ub-orange" />
          {mode === 'guest' ? 'Log in as Admin' : 'Switch to Guest'}
        </button>

        <img
          src="/themes/Yaru/status/ubuntu_white_hex.svg"
          alt="Ubuntu"
          className="w-28 opacity-85"
        />
      </footer>
    </motion.div>
  )
}
