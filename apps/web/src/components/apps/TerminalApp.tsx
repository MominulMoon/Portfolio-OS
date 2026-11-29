import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { PROFILE } from '@/config/profile'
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
  const { closeApp, openApp } = useDesktop()
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 1,
      output: `Welcome to ${PROFILE.fullName}'s Ubuntu Terminal. Type "help" to list commands.`,
    },
  ])
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [historyIdx, setHistoryIdx] = useState(-1)
  const bottomRef = useRef<HTMLDivElement>(null)

  const promptLabel = `${PROFILE.username}@${PROFILE.hostname}:~$`

  function runCommand(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed) return

    const [cmd, ...args] = trimmed.split(/\s+/)
    const arg = args.join(' ')

    if (cmd === 'clear') {
      setLines([])
      return
    }
    if (cmd === 'exit') {
      closeApp('terminal')
      return
    }

    let output = ''
    switch (cmd) {
      case 'help':
        output =
          'Available commands: help, whoami, ls, cat <file>, projects, neofetch, open <app>, clear, exit'
        break
      case 'whoami':
        output = `${PROFILE.fullName} (${PROFILE.username}) — ${PROFILE.role}`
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
          `Role: ${PROFILE.role}`,
          `Location: ${PROFILE.location}`,
        ].join('\n')
        break
      case 'open':
        if (arg) {
          openApp(arg)
          output = `Opening "${arg}"...`
        } else {
          output = 'Usage: open <about|contact|settings|chrome|vscode|spotify|calc|trash>'
        }
        break
      case 'sudo':
        output = `Nice try, ${PROFILE.username} is not in the sudoers file. This incident will be reported.`
        break
      default:
        output = `bash: ${cmd}: command not found. Type "help" for available commands.`
    }

    setLines((prev) => [...prev, { id: Date.now(), prompt: `${promptLabel} ${trimmed}`, output }])
    setHistory((prev) => [trimmed, ...prev])
    setHistoryIdx(-1)
    window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 20)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    runCommand(input)
    setInput('')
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
            autoFocus
            spellCheck={false}
            className="flex-1 bg-transparent text-foreground focus:outline-none"
          />
        </form>
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
