import { useEffect, useState } from 'react'
import { BarChart3, Inbox, MessageSquare, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'

interface ContactMsg {
  id: number
  name: string
  email: string
  subject: string
  message: string
  createdAt: string
}

interface GuestEntry {
  id: number
  author: string
  role: string
  message: string
  createdAt: string
}

interface AnalyticsSummary {
  totalEvents: number
  breakdown: Array<{ eventType: string; target: string; count: number }>
}

export function AdminInboxPanel({ token }: { token: string }) {
  const [messages, setMessages] = useState<ContactMsg[]>([])
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try {
      const res = await api.api.contact.$get({}, { headers: { Authorization: `Bearer ${token}` } })
      if (res.ok) {
        const data = await res.json()
        setMessages(data.messages)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [token])

  async function remove(id: number) {
    const res = await api.api.contact[':id'].$delete(
      { param: { id: String(id) } },
      { headers: { Authorization: `Bearer ${token}` } },
    )
    if (res.ok) setMessages((prev) => prev.filter((m) => m.id !== id))
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-white">
        <Inbox className="size-4 text-ub-orange" />
        <span>Contact Inbox ({messages.length})</span>
      </div>

      {loading ? (
        <p className="text-xs text-muted-foreground">Loading messages...</p>
      ) : messages.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-black/20 p-6 text-center text-xs text-muted-foreground">
          No messages yet.
        </p>
      ) : (
        messages.map((msg) => (
          <div key={msg.id} className="rounded-xl border border-white/10 bg-black/25 p-4 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-white">{msg.subject}</div>
                <div className="mt-0.5 text-[11px] text-ub-orange">
                  {msg.name} · {msg.email}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void remove(msg.id)}
                className="rounded p-1 text-muted-foreground hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                title="Delete message"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
            <p className="mt-2.5 whitespace-pre-wrap text-foreground/90">{msg.message}</p>
            <div className="mt-2 text-[10px] text-muted-foreground">
              {new Date(msg.createdAt).toLocaleString()}
            </div>
          </div>
        ))
      )}
    </div>
  )
}

export function AdminGuestbookPanel({ token }: { token: string }) {
  const [entries, setEntries] = useState<GuestEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.api.guestbook
      .$get()
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.entries) setEntries(data.entries)
      })
      .finally(() => setLoading(false))
  }, [])

  async function remove(id: number) {
    const res = await api.api.guestbook[':id'].$delete(
      { param: { id: String(id) } },
      { headers: { Authorization: `Bearer ${token}` } },
    )
    if (res.ok) setEntries((prev) => prev.filter((e) => e.id !== id))
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-white">
        <MessageSquare className="size-4 text-ub-orange" />
        <span>Guestbook Moderation ({entries.length})</span>
      </div>

      {loading ? (
        <p className="text-xs text-muted-foreground">Loading guestbook...</p>
      ) : entries.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-black/20 p-6 text-center text-xs text-muted-foreground">
          No guestbook entries yet.
        </p>
      ) : (
        entries.map((entry) => (
          <div
            key={entry.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-black/25 p-3.5 text-xs"
          >
            <div>
              <div className="font-semibold text-white">
                {entry.author}{' '}
                <span className="font-normal text-muted-foreground">· {entry.role}</span>
              </div>
              <p className="mt-1 text-foreground/90">{entry.message}</p>
            </div>
            <button
              type="button"
              onClick={() => void remove(entry.id)}
              className="rounded p-1 text-muted-foreground hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
              title="Delete entry"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        ))
      )}
    </div>
  )
}

export function AdminAnalyticsPanel({ token }: { token: string }) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null)

  useEffect(() => {
    api.api.analytics.summary
      .$get({}, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setSummary(data)
      })
      .catch(() => {})
  }, [token])

  const sorted = [...(summary?.breakdown ?? [])].sort((a, b) => b.count - a.count)
  const maxCount = sorted[0]?.count || 1

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <BarChart3 className="size-4 text-ub-orange" />
          <span>Portfolio Analytics</span>
        </div>
        <span className="rounded-full bg-ub-orange/20 px-2.5 py-0.5 text-xs font-semibold text-orange-200">
          {summary?.totalEvents ?? 0} total events
        </span>
      </div>

      <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/25 p-4">
        {sorted.length === 0 ? (
          <p className="text-xs text-muted-foreground">No app-open events logged yet.</p>
        ) : (
          sorted.map((row) => (
            <div key={`${row.eventType}-${row.target}`} className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-white">
                  {row.target} <span className="text-muted-foreground">({row.eventType})</span>
                </span>
                <span className="font-semibold text-ub-orange">{row.count}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-ub-orange"
                  style={{ width: `${Math.round((row.count / maxCount) * 100)}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
