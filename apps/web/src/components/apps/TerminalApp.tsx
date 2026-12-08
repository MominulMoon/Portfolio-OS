import { Cpu, Terminal as TerminalIcon } from 'lucide-react'
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import {
  autocompleteInput,
  commitShell,
  formatPromptPath,
  runVfsCommand,
  useShell,
} from '@/lib/vfs'
import { APPS } from '@/config/apps'
import { PROFILE } from '@/config/profile'
import { COLOR_THEMES } from '@/config/themes'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

const UnkernelTerminal = lazy(() => import('./UnkernelTerminal'))

type TerminalMode = 'portfolio' | 'linux'

interface TerminalLine {
  id: number
  prompt?: string
  output: string
}

const SCROLLBACK_KEY = 'ub-terminal-scrollback-v1'
const SCROLLBACK_LIMIT = 200

const PORTFOLIO_CMDS = [
  'ask',
  'stats',
  'guestbook',
  'theme',
  'open',
  'linux',
  'whoami',
  'projects',
  'neofetch',
  'history',
  'clear',
  'exit',
]

const BANNER =
  'Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-portfolio x86_64)\nType "help" for commands, "linux" to boot a real Linux 7.x Wasm kernel, or Tab to autocomplete.'

function loadScrollback(): TerminalLine[] {
  try {
    const raw = window.localStorage.getItem(SCROLLBACK_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (line): line is TerminalLine =>
          Boolean(line) &&
          typeof (line as TerminalLine).id === 'number' &&
          typeof (line as TerminalLine).output === 'string',
      )
      .slice(-SCROLLBACK_LIMIT)
  } catch {
    return []
  }
}

export function TerminalApp() {
  const { closeApp, openApp, setThemeId, themeId, profile, authMode, notify } = useDesktop()
  const shell = useShell()
  const [mode, setMode] = useState<TerminalMode>('portfolio')
  const [lines, setLines] = useState<TerminalLine[]>(() => {
    const saved = loadScrollback()
    return saved.length > 0 ? saved : [{ id: 1, output: BANNER }]
  })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<string[]>([])
  const [historyIdx, setHistoryIdx] = useState(-1)
  const bottomRef = useRef<HTMLDivElement>(null)

  const cwdDisplay = formatPromptPath(shell.cwd)
  const promptLabel = `${PROFILE.username}@${PROFILE.hostname}:${cwdDisplay}$`

  // Keep the scrollback (and with it the shell's output) across window closes and reloads.
  useEffect(() => {
    try {
      window.localStorage.setItem(SCROLLBACK_KEY, JSON.stringify(lines.slice(-SCROLLBACK_LIMIT)))
    } catch {
      // storage unavailable — the session still works in memory
    }
  }, [lines])

  function appendLine(prompt: string | undefined, output: string) {
    setLines((prev) => [...prev, { id: Date.now() + Math.random(), prompt, output }])
    window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 20)
  }

  async function runCommand(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed || busy) return

    const [cmd, ...args] = trimmed.split(/\s+/)
    const arg = args.join(' ')
    const fullPrompt = `${promptLabel} ${trimmed}`

    setHistory((prev) => [trimmed, ...prev])
    setHistoryIdx(-1)

    if (cmd === 'clear') {
      setLines([])
      return
    }
    if (cmd === 'exit') {
      closeApp('terminal')
      return
    }
    if (cmd === 'linux') {
      setMode('linux')
      return
    }
    if (cmd === 'history') {
      appendLine(
        fullPrompt,
        [...history]
          .reverse()
          .map((h, i) => `${i + 1}  ${h}`)
          .join('\n') || '(empty)',
      )
      return
    }

    // Filesystem commands mutate the shared VFS so Files / Trash stay in sync.
    const vfsOut = runVfsCommand(shell, trimmed)
    if (vfsOut !== null) {
      commitShell()
      appendLine(fullPrompt, vfsOut)
      return
    }

    if (cmd === 'ask') {
      if (!arg) return appendLine(fullPrompt, 'Usage: ask <question about Moon>')
      setBusy(true)
      appendLine(fullPrompt, 'Querying M...')
      try {
        const res = await api.api.chat.$post({ json: { message: arg } })
        appendLine(
          undefined,
          res.ok ? (await res.json()).reply : 'Error: M could not answer right now.',
        )
      } catch {
        appendLine(undefined, 'Error: Could not reach /api/chat.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (cmd === 'stats') {
      setBusy(true)
      appendLine(fullPrompt, 'Fetching live Codeforces & GitHub stats...')
      try {
        const res = await api.api.stats.$get()
        if (!res.ok) {
          appendLine(undefined, 'Could not load stats.')
        } else {
          const data = await res.json()
          const cfLine = data.codeforces
            ? `Codeforces (@${data.codeforces.handle}): Rating ${data.codeforces.rating} (max ${data.codeforces.maxRating}, ${data.codeforces.rank}) | Solved: ${data.codeforces.solvedCount}`
            : 'Codeforces: unavailable'
          const ghLine = data.github
            ? `GitHub (@${data.github.handle}): ${data.github.publicRepos} repos | ${data.github.stars} stars | ${data.github.followers} followers`
            : 'GitHub: unavailable'
          appendLine(undefined, `${cfLine}\n${ghLine}`)
        }
      } catch {
        appendLine(undefined, 'Error: Could not reach /api/stats.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (cmd === 'guestbook') {
      setBusy(true)
      try {
        const res = await api.api.guestbook.$get()
        if (!res.ok) appendLine(fullPrompt, 'Could not load guestbook.')
        else {
          const data = await res.json()
          appendLine(
            fullPrompt,
            data.entries.length === 0
              ? 'Guestbook is empty.'
              : data.entries
                  .slice(0, 5)
                  .map((e) => `• ${e.author} (${e.role}): "${e.message}"`)
                  .join('\n'),
          )
        }
      } catch {
        appendLine(fullPrompt, 'Error: Could not reach /api/guestbook.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (cmd === 'theme') {
      const names = COLOR_THEMES.map((t) => `${t.id}${t.id === themeId ? ' (active)' : ''}`).join(
        ', ',
      )
      if (!arg || arg === 'list')
        return appendLine(fullPrompt, `Themes: ${names}\nUsage: theme <id>`)
      const match = COLOR_THEMES.find(
        (t) => t.id === arg || t.name.toLowerCase() === arg.toLowerCase(),
      )
      if (!match) return appendLine(fullPrompt, `Theme "${arg}" not found. Available: ${names}`)
      setThemeId(match.id)
      notify({
        title: 'Theme switched',
        body: `The colour theme is now ${match.name}.`,
        icon: '/themes/Yaru/apps/gnome-control-center.png',
      })
      appendLine(fullPrompt, `Switched OS theme to ${match.name}.`)
      return
    }

    let output = ''
    switch (cmd) {
      case 'help':
        output = [
          'Filesystem: pwd, cd, ls, cat, mkdir, touch, rm [-r | -rf], echo [> file], tree, grep, uname [-a], date',
          'Trash:      trash-list  (rm moves to Trash, rm -rf deletes forever; restore in the Trash app)',
          `Portfolio:  ask <q>, stats, guestbook, theme <id|list>, open <app>, projects, neofetch, whoami`,
          'Kernel:     linux  (boot a real Linux 7.x kernel in WebAssembly via unkernel)',
          'Shell:      history, clear, exit  (Tab to autocomplete, Up/Down for history)',
        ].join('\n')
        break
      case 'whoami':
        output = `${profile.fullName} (${PROFILE.username}) — ${profile.role}`
        break
      case 'projects':
        output = PROFILE.projects.map((p) => `• ${p.title} (${p.date}) — ${p.summary}`).join('\n')
        break
      case 'neofetch':
        output = [
          `${PROFILE.username}@${PROFILE.hostname}`,
          '----------------',
          'OS: Ubuntu 24.04.1 LTS (Portfolio Edition)',
          'Kernel: 6.8.0-portfolio x86_64',
          'Stack: React 19 + TanStack Router + Tailwind v4 + Hono + Postgres',
          `Theme: ${themeId}`,
          `Role: ${profile.role}`,
        ].join('\n')
        break
      case 'open': {
        const target = APPS.find(
          (a) => a.id === arg && Boolean(a.component) && (!a.adminOnly || authMode === 'admin'),
        )
        if (target) {
          openApp(target.id)
          output = `Opening "${target.title}"...`
        } else {
          const ids = APPS.filter((a) => a.component && (!a.adminOnly || authMode === 'admin')).map(
            (a) => a.id,
          )
          output = arg
            ? `open: unknown app "${arg}". Available: ${ids.join(', ')}`
            : `Usage: open <app>  — available: ${ids.join(', ')}`
        }
        break
      }
      case 'sudo':
        output = `${PROFILE.username} is not in the sudoers file. This incident will be reported.`
        break
      default:
        output = `bash: ${cmd}: command not found. Type "help" for available commands.`
    }

    appendLine(fullPrompt, output)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const cmd = input
    setInput('')
    void runCommand(cmd)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Tab') {
      event.preventDefault()
      setInput((prev) => autocompleteInput(shell, prev, PORTFOLIO_CMDS))
      return
    }
    if (event.key === 'ArrowUp' && history.length > 0) {
      event.preventDefault()
      const nextIdx = Math.min(historyIdx + 1, history.length - 1)
      setHistoryIdx(nextIdx)
      setInput(history[nextIdx])
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      const nextIdx = historyIdx - 1
      if (nextIdx < 0) {
        setHistoryIdx(-1)
        setInput('')
      } else {
        setHistoryIdx(nextIdx)
        setInput(history[nextIdx])
      }
    }
  }

  return (
    <div className="flex h-full w-full flex-col bg-ub-aubergine-dark font-mono text-sm text-foreground">
      <div className="flex items-center justify-between border-b border-white/10 bg-black/30 px-2 py-1 text-xs">
        <div className="flex items-center gap-1" role="tablist" aria-label="Terminal mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'portfolio'}
            onClick={() => setMode('portfolio')}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 transition ${
              mode === 'portfolio'
                ? 'bg-white/15 text-white'
                : 'text-white/65 hover:bg-white/10 hover:text-white'
            }`}
          >
            <TerminalIcon className="h-3.5 w-3.5" />
            Portfolio Shell
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'linux'}
            onClick={() => setMode('linux')}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 transition ${
              mode === 'linux'
                ? 'bg-[#e95420]/90 text-white'
                : 'text-white/65 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            Linux 7.x (Wasm)
          </button>
        </div>
        <span className="hidden text-[11px] text-white/45 sm:inline">
          {mode === 'linux' ? 'unkernel · real Linux kernel' : 'instant VFS shell'}
        </span>
      </div>

      {mode === 'linux' ? (
        <div className="min-h-0 flex-1">
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center text-xs text-white/70">
                Loading Linux 7.x WebAssembly runtime...
              </div>
            }
          >
            <UnkernelTerminal />
          </Suspense>
        </div>
      ) : (
        <div className="window-scroll flex-1 space-y-2 overflow-y-auto p-3">
          {lines.map((line) => (
            <div key={line.id} className="whitespace-pre-wrap break-words">
              {line.prompt ? <div className="text-emerald-400">{line.prompt}</div> : null}
              {line.output ? <div className="text-foreground/90">{line.output}</div> : null}
            </div>
          ))}
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <span className="shrink-0 text-emerald-400">{promptLabel}</span>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={busy}
              autoFocus
              spellCheck={false}
              className="flex-1 bg-transparent text-foreground focus:outline-none disabled:opacity-50"
            />
          </form>
          <div ref={bottomRef} />
        </div>
      )}
    </div>
  )
}
