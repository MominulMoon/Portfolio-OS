import { useEffect, useState } from 'react'
import { ExternalLink, RefreshCw } from 'lucide-react'
import { COLOR_THEMES } from '@/config/themes'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

interface StatsData {
  codeforces: {
    handle: string
    rating: number
    maxRating: number
    rank: string
    maxRank: string
    contribution: number
    solvedCount: number
    contests: number
    history: Array<{ contestName: string; newRating: number }>
  } | null
  github: {
    handle: string
    publicRepos: number
    followers: number
    following: number
    stars: number
  } | null
  fetchedAt: string
}

const RANK_COLORS: Record<string, string> = {
  newbie: '#9ca3af',
  pupil: '#22c55e',
  specialist: '#06b6d4',
  expert: '#3b82f6',
  'candidate master': '#a855f7',
  master: '#f59e0b',
  'international master': '#f59e0b',
  grandmaster: '#ef4444',
}

function Sparkline({ history }: { history: Array<{ newRating: number }> }) {
  if (history.length < 2) return null
  const ratings = history.map((h) => h.newRating)
  const min = Math.min(...ratings)
  const max = Math.max(...ratings)
  const w = 240
  const h = 52
  const pad = 4

  const points = ratings
    .map((r, i) => {
      const x = pad + (i / (ratings.length - 1)) * (w - pad * 2)
      const y = pad + ((max - r) / (max - min || 1)) * (h - pad * 2)
      return `${x},${y}`
    })
    .join(' ')

  const delta = ratings[ratings.length - 1] - ratings[0]
  const color = delta >= 0 ? '#10b981' : '#ef4444'

  return (
    <div className="flex items-center gap-3">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-10 w-44" role="img">
        <title>Codeforces rating history</title>
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-mono text-xs font-semibold" style={{ color }}>
        {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)} pts
      </span>
    </div>
  )
}

export function StatsApp() {
  const { themeId, profile } = useDesktop()
  const [data, setData] = useState<StatsData | null>(null)
  const [loading, setLoading] = useState(true)

  const activeTheme = COLOR_THEMES.find((t) => t.id === themeId) ?? COLOR_THEMES[0]
  const chartHex = activeTheme.accent.replace('#', '')

  async function loadStats() {
    setLoading(true)
    try {
      const res = await api.api.stats.$get()
      if (res.ok) {
        setData(await res.json())
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadStats()
  }, [])

  const cf = data?.codeforces
  const gh = data?.github

  return (
    <div className="window-scroll h-full w-full overflow-y-auto bg-[#17171a] p-5 text-foreground">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-white">Competitive &amp; Dev Stats</h1>
            <p className="text-xs text-muted-foreground">
              Live Codeforces &amp; GitHub profile cached via Hono
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadStats()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Codeforces */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <a
              href={profile.codeforcesUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-ub-orange"
            >
              Codeforces{' '}
              <span className="font-mono text-xs text-muted-foreground">
                @{cf?.handle ?? profile.codeforcesUrl.split('/').filter(Boolean).pop()}
              </span>
              <ExternalLink className="size-3.5" />
            </a>
            {cf ? (
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize"
                style={{
                  backgroundColor: `${RANK_COLORS[cf.rank.toLowerCase()] ?? '#e95420'}25`,
                  color: RANK_COLORS[cf.rank.toLowerCase()] ?? '#e95420',
                }}
              >
                {cf.rank}
              </span>
            ) : null}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-xl bg-white/5" />
              ))}
            </div>
          ) : cf ? (
            <>
              <Sparkline history={cf.history} />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MetricCard label="Current Rating" value={cf.rating} sub={`Max ${cf.maxRating}`} />
                <MetricCard label="Solved Problems" value={cf.solvedCount} sub="unique AC" />
                <MetricCard label="Contests" value={cf.contests} sub="participated" />
                <MetricCard label="Contribution" value={cf.contribution} sub={cf.maxRank} />
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              Could not load Codeforces stats right now.
            </p>
          )}
        </section>

        {/* GitHub */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <a
            href={profile.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-ub-orange"
          >
            GitHub{' '}
            <span className="font-mono text-xs text-muted-foreground">
              @{gh?.handle ?? profile.githubUrl.split('/').filter(Boolean).pop()}
            </span>
            <ExternalLink className="size-3.5" />
          </a>

          <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/30 p-3">
            <img
              src={`https://ghchart.rshah.org/${chartHex}/${encodeURIComponent(gh?.handle ?? profile.githubUrl.split('/').filter(Boolean).pop() ?? '')}`}
              alt="GitHub contribution chart"
              className="mx-auto min-w-[520px] w-full"
            />
          </div>

          {gh ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MetricCard label="Public Repos" value={gh.publicRepos} sub="repositories" />
              <MetricCard label="Total Stars" value={gh.stars} sub="across repos" />
              <MetricCard label="Followers" value={gh.followers} sub="developers" />
              <MetricCard label="Following" value={gh.following} sub="developers" />
            </div>
          ) : !loading ? (
            <p className="text-xs text-muted-foreground">
              Could not load GitHub profile right now.
            </p>
          ) : null}
        </section>
      </div>
    </div>
  )
}

function MetricCard({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-xl font-bold text-white">{value.toLocaleString()}</div>
      <div className="text-[10px] capitalize text-ub-orange">{sub}</div>
    </div>
  )
}
