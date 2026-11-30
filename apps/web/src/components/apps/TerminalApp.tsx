import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { PROFILE } from '@/config/profile'
import { COLOR_THEMES } from '@/config/themes'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

interface TerminalLine {
  id: number
  prompt?: string
  output: string
}

const VIRTUAL_FILES: Record<string, string> = {
  'about.txt': `${PROFILE.fullName} — ${PROFILE.role}\n${PROFILE.bio.join('\n')}`,
  'skills.txt': [...PROFILE.languagesAndTools, ...PROFILE.frameworksAndLibraries].join(', '),
  'contact.txt': `Email: ${PROFILE.email}\nGitHub: ${PROFILE.githubUrl}`,
}

export function TerminalApp() {
  const { closeApp, openApp, setThemeId, themeId, profile } = useDesktop()
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 1,
      output: `Welcome to ${profile.fullName}'s Ubuntu Terminal. Type "help" for commands (try: ask, stats, guestbook, theme).`,
    },
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<string[]>([])
  const [historyIdx, setHistoryIdx] = useState(-1)
  const bottomRef = useRef<HTMLDivElement>(null)

  const promptLabel = `${PROFILE.username}@${PROFILE.hostname}:~$`

  function scrollToBottom() {
    window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 20)
  }

  function appendLine(prompt: string | undefined, output: string) {
    setLines((prev) => [...prev, { id: Date.now() + Math.random(), prompt, output }])
    scrollToBottom()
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

    if (cmd === 'ask') {
      if (!arg) {
        appendLine(fullPrompt, 'Usage: ask <question about Moon>')
        return
      }
      setBusy(true)
      appendLine(fullPrompt, 'Querying M...')
      try {
        const res = await api.api.chat.$post({ json: { message: arg } })
        if (!res.ok) {
          appendLine(undefined, 'Error: M could not answer right now.')
        } else {
          const data = await res.json()
          appendLine(undefined, data.reply)
        }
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
            ? `Codeforces (@${data.codeforces.handle}): Rating ${data.codeforces.rating} (max ${data.codeforces.maxRating}, ${data.codeforces.rank}) | Solved: ${data.codeforces.solvedCount} | Contests: ${data.codeforces.contests}`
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
        if (!res.ok) {
          appendLine(fullPrompt, 'Could not load guestbook.')
        } else {
          const data = await res.json()
          if (data.entries.length === 0) {
            appendLine(fullPrompt, 'Guestbook is empty. Open Guestbook to sign!')
          } else {
            const text = data.entries
              .slice(0, 5)
              .map((e) => `• ${e.author} (${e.role}): "${e.message}"`)
              .join('\n')
            appendLine(fullPrompt, text)
          }
        }
      } catch {
        appendLine(fullPrompt, 'Error: Could not reach /api/guestbook.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (cmd === 'theme') {
      const names = COLOR_THEMES.map((t) => `${t.id}${t.id === themeId ? ' (active)' : ''}`).join(', ')
      if (!arg || arg === 'list') {
        appendLine(fullPrompt, `Available themes: ${names}\nUsage: theme <id>`)
        return
      }
      const match = COLOR_THEMES.find((t) => t.id === arg || t.name.toLowerCase() === arg.toLowerCase())
      if (!match) {
        appendLine(fullPrompt, `Theme "${arg}" not found. Available: ${names}`)
        return
      }
      setThemeId(match.id)
      appendLine(fullPrompt, `Switched OS theme to ${match.name} (${match.id}).`)
      return
    }

    let output = ''
    switch (cmd) {
      case 'help':
        output = [
          'Built-in commands:',
          '  ask <question>    Ask M (Gemini AI) about Moon',
          '  stats             Show live Codeforces & GitHub stats',
          '  guestbook         Show recent guestbook signatures',
          '  theme <id|list>   Switch OS color theme',
          '  open <app>        Launch an app (about, moon-gpt, motion, stats, files, moon-kart, ...)',
          '  whoami, ls, cat <file>, projects, neofetch, clear, exit',
        ].join('\n')
        break
      case 'whoami':
        output = `${profile.fullName} (${PROFILE.username}) — ${profile.role}`
        break
      case 'ls':
        output = Object.keys(VIRTUAL_FILES).join('   ')
        break
      case 'cat':
        output = VIRTUAL_FILES[arg] ?? `cat: ${arg || '(missing file)'}: No such file`
        break
      case 'projects':
        output = PROFILE.projects.map((p) => `• ${p.title} (${p.date}) — ${p.summary}`).join('\n')
        break
      case 'neofetch':
        output = [
          `${PROFILE.username}@${PROFILE.hostname}`,
          '----------------',
          'OS: Ubuntu 24.04 Portfolio Edition',
          'Stack: React 19 + TanStack Router + Tailwind v4 + Hono + Postgres',
          `Theme: ${themeId}`,
          `Role: ${profile.role}`,
          `Location: ${profile.location}`,
        ].join('\n')
        break
      case 'open':
        if (arg) {
          openApp(arg)
          output = `Opening "${arg}"...`
        } else {
          output = 'Usage: open <about|moon-gpt|motion|stats|files|guestbook|moon-kart|settings|contact>'
        }
        break
      case 'sudo':
        output = `Nice try, ${PROFILE.username} is not in the sudoers file. This incident will be reported.`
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
    <div className="flex h-full w-full flex-col bg-ub-aubergine-dark p-3 font-mono text-sm text-foreground">
      <div className="flex-1 space-y-2 overflow-y-auto">
        {lines.map((line) => (
          <div key={line.id} className="whitespace-pre-wrap break-words">
            {line.prompt ? <div className="text-emerald-400">{line.prompt}</div> : null}
            <div className="text-foreground/90">{line.output}</div>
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
    </div>
  )
}
