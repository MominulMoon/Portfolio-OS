import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { RotateCcw, Send, Sparkles } from 'lucide-react'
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

const SUGGESTIONS = [
  "What is Moon's education & CGPA?",
  "Tell me about Moon's top projects",
  'What tech stack does Moon use?',
  'How can I contact Moon?',
]

export function MoonGptApp() {
  const { notify, focusedWindowId, minimizedWindows } = useDesktop()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined)
  const bottomRef = useRef<HTMLDivElement>(null)

  // Whether this window is hidden when a reply arrives (read at reply time, not send time).
  const visibilityRef = useRef({ focusedWindowId, minimizedWindows })
  visibilityRef.current = { focusedWindowId, minimizedWindows }
  const isInBackground = () =>
    visibilityRef.current.focusedWindowId !== 'moon-gpt' ||
    Boolean(visibilityRef.current.minimizedWindows['moon-gpt'])

  function toPlainText(markdown: string): string {
    return markdown
      .replace(/```[\s\S]*?```/g, ' [code] ')
      .replace(/[#*_`>~]+/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim()
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  async function sendMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed || loading) return

    setError('')
    setInput('')
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }])
    setLoading(true)

    try {
      const res = await api.api.chat.$post({
        json: {
          message: trimmed,
          ...(interactionId ? { previousInteractionId: interactionId } : {}),
        },
      })

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        const message = body?.error ?? 'Could not get a reply from Moon GPT.'
        setError(message)
        if (isInBackground()) notify({ title: 'M could not reply', body: message, sound: 'error' })
        return
      }

      const data = await res.json()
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

  return (
    <div className="flex h-full w-full flex-col bg-[#16161a] text-foreground">
      <div className="flex items-center justify-between border-b border-white/10 bg-black/25 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <img src="/themes/Yaru/apps/moon-gpt.svg" alt="M" className="size-7 rounded-lg" />
          <div>
            <h2 className="text-xs font-semibold text-white">M</h2>
            <p className="text-[11px] text-muted-foreground">
              Ask anything about {PROFILE.fullName}
            </p>
          </div>
        </div>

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

      <div className="window-scroll flex-1 overflow-y-auto p-4">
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
                  onClick={() => void sendMessage(prompt)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-left text-xs text-foreground/90 transition hover:border-ub-orange/50 hover:bg-white/10 cursor-pointer"
                >
                  <Sparkles className="size-3.5 shrink-0 text-ub-orange" />
                  <span>{prompt}</span>
                </button>
              ))}
            </div>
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

            {error ? (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </p>
            ) : null}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-white/10 bg-black/25 p-3">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about MD Moon Babu..."
            disabled={loading}
            className="flex-1 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-ub-orange focus:outline-none disabled:opacity-50"
          />
          <Button
            type="submit"
            size="icon"
            disabled={loading || !input.trim()}
            className="size-9 rounded-xl"
          >
            <Send className="size-4" />
          </Button>
        </div>
      </form>
    </div>
  )
}
