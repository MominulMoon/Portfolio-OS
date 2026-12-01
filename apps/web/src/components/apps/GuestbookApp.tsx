import { useEffect, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

interface GuestbookEntry {
  id: number
  author: string
  role: string
  message: string
  createdAt: string
}

export function GuestbookApp() {
  const { notify } = useDesktop()
  const [entries, setEntries] = useState<GuestbookEntry[]>([])
  const [author, setAuthor] = useState('')
  const [role, setRole] = useState('')
  const [message, setMessage] = useState('')
  // Honeypot: stays empty for humans, gets filled by bots.
  const [website, setWebsite] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function loadEntries() {
    try {
      const res = await api.api.guestbook.$get()
      if (res.ok) {
        const data = await res.json()
        setEntries(data.entries)
      }
    } catch {
      // ignore if offline
    }
  }

  useEffect(() => {
    void loadEntries()
  }, [])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const res = await api.api.guestbook.$post({
        json: {
          author: author.trim(),
          role: role.trim() || 'Visitor',
          message: message.trim(),
          website,
        },
      })
      if (!res.ok) {
        const message = 'Could not post note. Please check your input.'
        setError(message)
        notify({
          title: 'Guestbook',
          body: message,
          icon: '/themes/Yaru/apps/guestbook.svg',
          sound: 'error',
        })
        return
      }
      const data = await res.json()
      setEntries((prev) => [data.entry, ...prev])
      notify({
        title: 'Guestbook signed',
        body: `Thanks, ${data.entry.author}! Your note is now visible to every visitor.`,
        icon: '/themes/Yaru/apps/guestbook.svg',
        sound: 'success',
      })
      setAuthor('')
      setRole('')
      setMessage('')
      setWebsite('')
    } catch {
      const message = 'Could not reach the server.'
      setError(message)
      notify({
        title: 'Guestbook',
        body: message,
        icon: '/themes/Yaru/apps/guestbook.svg',
        sound: 'error',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex h-full w-full flex-col bg-[#18181c] text-foreground">
      <form
        onSubmit={handleSubmit}
        className="space-y-2.5 border-b border-white/10 bg-black/25 p-4"
      >
        {/* Honeypot — hidden from people, tempting for bots. The API silently drops filled submissions. */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            required
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Your Name"
            className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white focus:border-ub-orange focus:outline-none"
          />
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Role / Company (optional)"
            className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white focus:border-ub-orange focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <input
            required
            minLength={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Leave a note for MD Moon Babu..."
            className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white focus:border-ub-orange focus:outline-none"
          />
          <Button type="submit" size="sm" disabled={submitting} className="gap-1.5">
            <Send className="size-3.5" />
            Sign
          </Button>
        </div>
        {error ? <p className="text-xs text-red-400">{error}</p> : null}
      </form>

      <div className="window-scroll flex-1 space-y-2.5 overflow-y-auto p-4">
        {entries.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted-foreground">
            Be the first to sign the guestbook.
          </p>
        ) : (
          entries.map((entry, idx) => (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.03, 0.25) }}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-white">
                  {entry.author} <span className="font-normal text-ub-orange">· {entry.role}</span>
                </div>
                <span className="text-[10px] text-muted-foreground">
                  {new Date(entry.createdAt).toLocaleDateString()}
                </span>
              </div>
              <p className="mt-1.5 text-foreground/90">{entry.message}</p>
            </motion.div>
          ))
        )}
      </div>
    </div>
  )
}
