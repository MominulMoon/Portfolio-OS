import { useEffect, useState, type FormEvent } from 'react'
import { BarChart3, Gauge, Inbox, MessageSquare, Save, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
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

interface ChatLimitStats {
  dailyLimit: number
  minuteLimit: number
  todayMessages: number
  todayUsers: number
  resetsAt: string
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

export function AdminAiLimitPanel({ token }: { token: string }) {
  const [stats, setStats] = useState<ChatLimitStats | null>(null)
  const [dailyLimitInput, setDailyLimitInput] = useState('6')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    setLoading(true)
    api.api.chat.admin.stats
      .$get({}, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setStats(data)
          setDailyLimitInput(String(data.dailyLimit))
        }
      })
      .catch(() => {
        setErrorMsg('Could not load AI limit stats.')
      })
      .finally(() => setLoading(false))
  }, [token])

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    const parsed = Number.parseInt(dailyLimitInput, 10)
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 500) {
      setErrorMsg('Enter a whole number between 1 and 500.')
      return
    }

    setSaving(true)
    setStatusMsg('')
    setErrorMsg('')
    try {
      const res = await api.api.chat.admin.limit.$put(
        { json: { dailyLimit: parsed } },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      if (!res.ok) {
        setErrorMsg('Failed to update daily limit.')
        return
      }
      const data = await res.json()
      setStats((prev) => (prev ? { ...prev, dailyLimit: data.dailyLimit } : prev))
      setDailyLimitInput(String(data.dailyLimit))
      setStatusMsg(`Per-user daily limit updated to ${data.dailyLimit} messages/day.`)
    } catch {
      setErrorMsg('Could not reach the Hono API server.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-white">
        <Gauge className="size-4 text-ub-orange" />
        <span>M AI User Limiter</span>
      </div>

      {loading ? (
        <p className="text-xs text-muted-foreground">Loading AI usage...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-black/25 p-3.5">
              <div className="text-[11px] text-muted-foreground">Messages Today</div>
              <div className="mt-1 text-lg font-semibold text-white">
                {stats?.todayMessages ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/25 p-3.5">
              <div className="text-[11px] text-muted-foreground">Active Users Today</div>
              <div className="mt-1 text-lg font-semibold text-white">{stats?.todayUsers ?? 0}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/25 p-3.5">
              <div className="text-[11px] text-muted-foreground">Burst Cap</div>
              <div className="mt-1 text-lg font-semibold text-white">
                {stats?.minuteLimit ?? 6}/min
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSave}
            className="space-y-3 rounded-xl border border-white/10 bg-black/25 p-4 text-xs"
          >
            <div>
              <h3 className="text-sm font-semibold text-white">Daily Quota Per User</h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Tracked per visitor (IP + HttpOnly cookie) and resets daily at 00:00 UTC. Admin
                sessions are always unlimited.
              </p>
            </div>

            {statusMsg ? (
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                {statusMsg}
              </p>
            ) : null}
            {errorMsg ? (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {errorMsg}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-foreground/90">
                <span>Messages / day:</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={dailyLimitInput}
                  onChange={(e) => setDailyLimitInput(e.target.value)}
                  className="w-24 rounded-lg border border-white/15 bg-black/30 px-3 py-1.5 text-xs text-white focus:border-ub-orange focus:outline-none"
                />
              </label>
              <Button type="submit" size="sm" disabled={saving}>
                <Save className="size-3.5" />
                {saving ? 'Saving...' : 'Save Limit'}
              </Button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}
