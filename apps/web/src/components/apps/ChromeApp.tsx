import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowUpRight, Bookmark, ExternalLink, Globe, Info, Search } from 'lucide-react'
import { PROFILE } from '@/config/profile'

const GOOGLE_HOME = 'https://www.google.com/webhp?igu=1'

interface LinkBookmark {
  label: string
  url: string
  description?: string
}

// Verified to allow being framed (no X-Frame-Options / frame-ancestors).
const EMBEDDABLE: LinkBookmark[] = [
  { label: 'Google', url: GOOGLE_HOME, description: 'Search the web' },
  {
    label: 'Wikipedia',
    url: 'https://en.wikipedia.org/wiki/Main_Page',
    description: 'The free encyclopedia',
  },
  { label: 'React', url: 'https://react.dev', description: 'React docs — embeddable' },
  {
    label: 'Rajshahi Map',
    url: 'https://www.openstreetmap.org/export/embed.html?bbox=88.5300%2C24.3600%2C88.6600%2C24.4400&layer=mapnik&marker=24.4000%2C88.5950',
    description: "Moon's city on OpenStreetMap",
  },
]

// Sites that send X-Frame-Options / frame-ancestors and would render a blank frame.
const BLOCKS_EMBEDDING: Record<string, string> = {
  'github.com': 'GitHub',
  'gist.github.com': 'GitHub Gist',
  'developer.mozilla.org': 'MDN',
  'bing.com': 'Bing',
  'duckduckgo.com': 'DuckDuckGo',
  'twitter.com': 'Twitter / X',
  'x.com': 'Twitter / X',
  'facebook.com': 'Facebook',
  'instagram.com': 'Instagram',
  'linkedin.com': 'LinkedIn',
  'youtube.com': 'YouTube',
  'codeforces.com': 'Codeforces',
  'stackoverflow.com': 'Stack Overflow',
  'reddit.com': 'Reddit',
  'netflix.com': 'Netflix',
}

const MOON_LINKS: LinkBookmark[] = [
  { label: 'GitHub', url: PROFILE.githubUrl },
  { label: 'LinkedIn', url: PROFILE.linkedinUrl },
  { label: 'Codeforces', url: PROFILE.codeforcesUrl },
  { label: 'Old portfolio', url: 'https://moonportfolio2715.netlify.app/' },
  { label: 'CV (PDF)', url: PROFILE.resumeUrl },
]

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase()
  } catch {
    return ''
  }
}

/** Name of the embedding-blocking service for this URL, or null if it is not a known blocker. */
export function blockedSiteName(url: string): string | null {
  const host = hostOf(url)
  if (!host) return null
  if (BLOCKS_EMBEDDING[host]) return BLOCKS_EMBEDDING[host]
  const match = Object.keys(BLOCKS_EMBEDDING)
    .filter((key) => host.endsWith(`.${key}`))
    .sort((a, b) => b.length - a.length)[0]
  return match ? BLOCKS_EMBEDDING[match] : null
}

/** Turn typed text into a URL: bare text becomes a Google search (igu=1 keeps results embeddable). */
export function toUrl(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return GOOGLE_HOME
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/i.test(trimmed) && !trimmed.includes(' '))
    return `https://${trimmed}`
  return `https://www.google.com/search?igu=1&q=${encodeURIComponent(trimmed)}`
}

export function ChromeApp() {
  const [url, setUrl] = useState<string | null>(null) // null = start page
  const [addressInput, setAddressInput] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const blocked = url ? blockedSiteName(url) : null

  useEffect(() => {
    setAddressInput(
      url ? url.replace('https://www.google.com/webhp?igu=1', 'https://www.google.com') : '',
    )
  }, [url])

  const displayHost = useMemo(() => (url ? hostOf(url) : ''), [url])

  function navigate(next: string) {
    setUrl(next)
    setReloadKey((k) => k + 1)
  }

  function handleNavigate(event: FormEvent) {
    event.preventDefault()
    navigate(toUrl(addressInput))
  }

  function goHome() {
    setUrl(null)
    setAddressInput('')
  }

  const launchInNewTab = (
    <a
      href={url ?? GOOGLE_HOME}
      target="_blank"
      rel="noreferrer"
      title="Open in a new browser tab"
      className="rounded p-1 hover:bg-white/10 cursor-pointer"
    >
      <ExternalLink className="size-4 text-foreground" />
    </a>
  )

  return (
    <div className="flex h-full w-full flex-col bg-ub-cool-grey">
      {/* Tab strip */}
      <div className="flex items-end gap-1 border-b border-black/40 bg-[#1f1f1f] px-2 pt-1.5">
        <div className="flex h-7 items-center gap-2 rounded-t-lg bg-[#2b2b2b] px-3 text-[11px] text-foreground">
          <Globe className="size-3 text-ub-orange" />
          {url ? displayHost || 'New tab' : 'New tab'}
        </div>
      </div>

      {/* Navigation row */}
      <form
        onSubmit={handleNavigate}
        className="flex items-center gap-1 border-b border-black/40 bg-[#2b2b2b] px-2 py-1.5"
      >
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          title="Refresh"
          className="rounded p-1 hover:bg-white/10 cursor-pointer"
        >
          <img src="/themes/Yaru/status/chrome_refresh.svg" alt="Refresh" className="size-4" />
        </button>
        <button
          type="button"
          onClick={goHome}
          title="Home"
          className="rounded p-1 hover:bg-white/10 cursor-pointer"
        >
          <img src="/themes/Yaru/status/chrome_home.svg" alt="Home" className="size-4" />
        </button>
        <input
          type="text"
          value={addressInput}
          onChange={(e) => setAddressInput(e.target.value)}
          onFocus={(e) => e.target.select()}
          placeholder="Search Google or type a URL"
          spellCheck={false}
          className="flex-1 rounded-full bg-ub-grey px-3.5 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ub-orange"
        />
        {url ? launchInNewTab : null}
      </form>

      {/* Bookmarks bar */}
      <div className="window-scroll flex items-center gap-1 overflow-x-auto border-b border-black/40 bg-[#242424] px-2 py-1 text-[11px]">
        <Bookmark className="ml-1 size-3 shrink-0 text-muted-foreground" />
        {EMBEDDABLE.map((b) => (
          <button
            key={b.url}
            type="button"
            title={b.description}
            onClick={() => navigate(b.url)}
            className="shrink-0 rounded px-2 py-0.5 text-foreground/85 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            {b.label}
          </button>
        ))}
        <span className="mx-1 h-4 w-px shrink-0 bg-white/15" />
        {MOON_LINKS.map((b) => (
          <a
            key={b.label}
            href={b.url}
            target="_blank"
            rel="noreferrer"
            title={`${b.label} — opens in a new tab (this site does not allow embedding)`}
            className="flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-foreground/85 hover:bg-white/10 hover:text-white"
          >
            {b.label}
            <ArrowUpRight className="size-2.5 text-muted-foreground" />
          </a>
        ))}
      </div>

      {/* Content */}
      {url === null ? (
        <StartPage onPick={navigate} />
      ) : blocked ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[#1e1e1e] p-8 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-white/5">
            <Info className="size-7 text-amber-300" />
          </div>
          <h3 className="text-base font-semibold text-white">{blocked} refuses to be embedded</h3>
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
            This site sends an <code className="font-mono text-foreground">X-Frame-Options</code> /{' '}
            <code className="font-mono text-foreground">frame-ancestors</code> header, so browsers
            show a blank frame inside other pages. It opens fine in a real tab.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-ub-orange px-3.5 py-1.5 text-xs font-medium text-white hover:bg-ub-orange/90"
            >
              <ExternalLink className="size-3.5" />
              Open {displayHost} in a new tab
            </a>
            <button
              type="button"
              onClick={goHome}
              className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-foreground hover:bg-white/10 cursor-pointer"
            >
              Back to start page
            </button>
          </div>
        </div>
      ) : (
        <>
          <iframe
            key={reloadKey}
            src={url}
            title="Chrome"
            className="flex-1 w-full bg-white"
            ref={(el) => {
              if (el) el.contentWindow?.focus()
            }}
          />
          <div className="flex items-center justify-between gap-3 border-t border-black/40 bg-[#1f1f1f] px-3 py-1 text-[10px] text-muted-foreground">
            <span>
              Blank page? <span className="text-foreground/80">{displayHost}</span> probably blocks
              embedding — most sites do.
            </span>
            {launchInNewTab}
          </div>
        </>
      )}
    </div>
  )
}

function StartPage({ onPick }: { onPick: (url: string) => void }) {
  const [query, setQuery] = useState('')

  return (
    <div className="window-scroll flex-1 overflow-y-auto bg-[#1e1e1e]">
      <div className="mx-auto flex max-w-2xl flex-col items-center px-6 pt-12">
        <div className="flex items-center gap-3">
          <img
            src={PROFILE.avatarUrl}
            alt={PROFILE.fullName}
            className="size-12 rounded-full object-cover"
          />
          <h2 className="text-2xl font-medium text-white">
            <span className="text-blue-400">M</span>
            <span className="text-red-400">o</span>
            <span className="text-amber-300">o</span>
            <span className="text-blue-300">n</span>
            <span className="text-green-400">g</span>
            <span className="text-red-300">l</span>
            <span className="text-foreground">le</span>
          </h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            onPick(toUrl(query))
          }}
          className="mt-6 flex w-full items-center gap-2 rounded-full border border-white/15 bg-[#252527] px-4 py-2 focus-within:border-ub-orange"
        >
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Google or type a URL"
            autoFocus
            spellCheck={false}
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </form>

        <div className="mt-8 grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
          {EMBEDDABLE.map((b) => (
            <button
              key={b.url}
              type="button"
              onClick={() => onPick(b.url)}
              className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-center transition hover:border-ub-orange/50 hover:bg-white/[0.08] cursor-pointer"
            >
              <Globe className="size-6 text-ub-orange" />
              <span className="text-xs font-medium text-white">{b.label}</span>
              <span className="text-[10px] leading-snug text-muted-foreground">
                {b.description}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-8 w-full rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <h3 className="text-xs font-semibold text-white">{PROFILE.firstName}&apos;s links</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            These open in a new tab because their sites do not allow embedding.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {MOON_LINKS.map((b) => (
              <a
                key={b.label}
                href={b.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-foreground hover:border-ub-orange/60 hover:bg-white/10"
              >
                {b.label}
                <ArrowUpRight className="size-3" />
              </a>
            ))}
          </div>
        </div>

        <p className="mt-6 pb-8 text-center text-[11px] text-muted-foreground">
          Why is this limited? Browsers honour each site&rsquo;s{' '}
          <code className="font-mono">X-Frame-Options</code> / CSP{' '}
          <code className="font-mono">frame-ancestors</code>, which most sites set — only
          embed-friendly sites like Wikipedia, Google and react.dev can be shown here.
        </p>
      </div>
    </div>
  )
}
