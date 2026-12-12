import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { Clock, Infinity as InfinityIcon, RotateCcw, Send, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TiptapMarkdown } from '@/components/ui/TiptapMarkdown'
import { PROFILE } from '@/config/profile'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
}

interface ChatQuota {
  limit: number
  used: number
  remaining: number
  resetsAt: string
  unlimited: boolean
}

const MAX_MESSAGE_LENGTH = 2000

const SUGGESTIONS = [
  "What is Moon's education & CGPA?",
  "Tell me about Moon's top projects",
  'What tech stack does Moon use?',
  'How can I contact Moon?',
]

function formatResetCountdown(resetsAt: string, nowMs: number): string {
  const diffMs = new Date(resetsAt).getTime() - nowMs
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'soon'
  const totalMinutes = Math.ceil(diffMs / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours <= 0) return `${minutes}m`
  if (minutes === 0) return `${hours}h`
  return `${hours}h ${minutes}m`
}

export function MoonGptApp() {
  const { authMode, adminToken, notify, focusedWindowId, minimizedWindows } = useDesktop()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined)
  const [quota, setQuota] = useState<ChatQuota | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const authHeaders =
    authMode === 'admin' && adminToken
      ? { headers: { Authorization: `Bearer ${adminToken}` } }
      : undefined

  const isDailyLimited = quota !== null && !quota.unlimited && quota.remaining <= 0

  // Whether this window is hidden when a reply arrives (read at reply time, not send time).
  const visibilityRef = useRef({ focusedWindowId, minimizedWindows })
  visibilityRef.current = { focusedWindowId, minimizedWindows }
  const isInBackground = () =>
    visibilityRef.current.focusedWindowId !== 'moon-gpt' ||
    Boolean(visibilityRef.current.minimizedWindows['moon-gpt'])

  const refreshQuota = useCallback(async () => {
    try {
      const headers =
        authMode === 'admin' && adminToken
          ? { headers: { Authorization: `Bearer ${adminToken}` } }
          : undefined
      const res = await api.api.chat.limit.$get({}, headers)
      if (!res.ok) return
      const data = await res.json()
      setQuota(data.quota)
    } catch {
      // Server unreachable; keep current UI state until user retries.
    }
  }, [authMode, adminToken])

  useEffect(() => {
    void refreshQuota()
  }, [refreshQuota])

  useEffect(() => {
    if (!isDailyLimited || !quota) return
    const resetMs = new Date(quota.resetsAt).getTime()
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNowMs(current)
      if (current >= resetMs) {
        void refreshQuota()
      }
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [isDailyLimited, quota, refreshQuota])

  function toPlainText(markdown: string): string {
    return markdown
      .replace(/```[\s\S]*?```/g, ' [code] ')
      .replace(/[#*_`>~]+/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim()
  }

  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  async function sendMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed || loading || isDailyLimited) return

    const userMsgId = `u-${Date.now()}`
    setError('')
    setInput('')
    setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: trimmed }])
    setLoading(true)

    try {
      const res = await api.api.chat.$post(
        {
          json: {
            message: trimmed,
            ...(interactionId ? { previousInteractionId: interactionId } : {}),
          },
        },
        authHeaders,
      )

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string
          quota?: ChatQuota
        } | null
        if (body?.quota) setQuota(body.quota)
        if (res.status === 429) {
          setMessages((prev) => prev.filter((m) => m.id !== userMsgId))
          const hitDaily = body?.quota && !body.quota.unlimited && body.quota.remaining <= 0
          if (!hitDaily) setInput(trimmed)
        }
        const message = body?.error ?? 'Could not get a reply from Moon GPT.'
        setError(message)
        if (isInBackground()) notify({ title: 'M could not reply', body: message, sound: 'error' })
        return
      }

      const data = await res.json()
      setQuota(data.quota)
      setInteractionId(data.interactionId)
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.reply },
      ])
      if (isInBackground()) {
        const preview = toPlainText(data.reply)
        notify({
          title: 'M replied',
          body: preview.length > 140 ? `${preview.slice(0, 140)}…` : preview,
          icon: '/themes/Yaru/apps/moon-gpt.svg',
        })
      }
    } catch {
      const message = 'Could not reach the Hono API server. Make sure pnpm dev is running.'
      setError(message)
      if (isInBackground()) notify({ title: 'M is unreachable', body: message, sound: 'error' })
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void sendMessage(input)
  }

  function resetChat() {
    setMessages([])
    setInteractionId(undefined)
    setError('')
  }

  const resetCountdown = quota ? formatResetCountdown(quota.resetsAt, nowMs) : ''
  const resetLocalTime = quota
    ? new Date(quota.resetsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : ''

  const quotaTone = !quota
    ? ''
    : quota.unlimited
      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
      : quota.remaining <= 0
        ? 'border-red-500/35 bg-red-500/15 text-red-300'
        : quota.remaining <= 3
          ? 'border-amber-500/35 bg-amber-500/15 text-amber-300'
          : 'border-white/10 bg-white/[0.05] text-foreground/80'

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#16161a] text-foreground">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-black/25 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <img src="/themes/Yaru/apps/moon-gpt.svg" alt="M" className="size-7 rounded-lg" />
          <div>
            <h2 className="text-xs font-semibold text-white">M</h2>
            <p className="text-[11px] text-muted-foreground">
              Ask anything about {PROFILE.fullName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {quota ? (
            <span
              title={
                quota.unlimited
                  ? 'Admin accounts have unlimited questions'
                  : `${quota.remaining} of ${quota.limit} questions left today. Resets in ${resetCountdown} (${resetLocalTime}).`
              }
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${quotaTone}`}
            >
              {quota.unlimited ? (
                <>
                  <InfinityIcon className="size-3" />
                  <span>Unlimited</span>
                </>
              ) : (
                <span>
                  {quota.remaining}/{quota.limit} questions left
                </span>
              )}
            </span>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetChat}
            disabled={messages.length === 0 && !loading}
            className="h-7 gap-1.5 text-xs"
          >
            <RotateCcw className="size-3.5" />
            New Chat
          </Button>
        </div>
      </div>

      <div ref={scrollContainerRef} className="window-scroll min-h-0 flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center text-center">
            <img
              src="/themes/Yaru/apps/moon-gpt.svg"
              alt="M"
              className="size-14 rounded-2xl shadow-lg"
            />
            <h3 className="mt-3 text-base font-semibold text-white">Ask M</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Ask about Moon&apos;s projects, RUET CSE background, skills, or contact details.
            </p>
            <div className="mt-5 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading || isDailyLimited}
                  onClick={() => void sendMessage(prompt)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-left text-xs text-foreground/90 transition hover:border-ub-orange/50 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <Sparkles className="size-3.5 shrink-0 text-ub-orange" />
                  <span>{prompt}</span>
                </button>
              ))}
            </div>
            {error && !isDailyLimited ? (
              <p className="mt-4 w-full rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-3">
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'whitespace-pre-wrap bg-ub-orange text-white rounded-br-sm'
                      : 'border border-white/10 bg-white/[0.06] text-foreground/95 rounded-bl-sm'
                  }`}
                >
                  {msg.role === 'assistant' ? <TiptapMarkdown content={msg.text} /> : msg.text}
                </div>
              </motion.div>
            ))}

            {loading ? (
              <div className="flex justify-start">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-white/10 bg-white/[0.06] px-4 py-3">
                  <span className="size-1.5 animate-bounce rounded-full bg-ub-orange [animation-delay:-0.2s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-ub-orange [animation-delay:-0.1s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-ub-orange" />
                </div>
              </div>
            ) : null}

            {error && !isDailyLimited ? (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </p>
            ) : null}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-white/10 bg-black/25 p-3">
        <div className="mx-auto max-w-2xl space-y-2">
          {isDailyLimited && quota ? (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              <Clock className="size-3.5 shrink-0 text-amber-300" />
              <span>
                You&apos;ve used all {quota.limit} questions for today. Resets in {resetCountdown} (
                {resetLocalTime}).
              </span>
            </div>
          ) : null}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              maxLength={MAX_MESSAGE_LENGTH}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isDailyLimited
                  ? `Daily limit reached — resets in ${resetCountdown}`
                  : 'Ask anything about MD Moon Babu...'
              }
              disabled={loading || isDailyLimited}
              className="flex-1 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-ub-orange focus:outline-none disabled:opacity-50"
            />
            <Button
              type="submit"
              size="icon"
              disabled={loading || isDailyLimited || !input.trim()}
              className="size-9 rounded-xl"
            >
              <Send className="size-4" />
            </Button>
          </div>

          {input.length >= 1600 ? (
            <p className="text-right text-[10px] text-muted-foreground">
              {input.length}/{MAX_MESSAGE_LENGTH}
            </p>
          ) : null}
        </div>
      </form>
    </div>
  )
}
