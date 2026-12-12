import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { Container, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  checkSupport,
  type CommandsOption,
  createKernel,
  type KernelHandle,
  MemoryFs,
  wispBackend,
} from 'unkernel/web'
import { APPS } from '@/config/apps'
import { PROFILE } from '@/config/profile'
import { COLOR_THEMES } from '@/config/themes'
import { api } from '@/lib/api'
import {
  buildDockerCliInstallCommand,
  formatBootProgress,
  syncMemoryFsChangeToVfs,
  vfsDirToFsTree,
} from '@/lib/unkernel-bridge'
import { getNode, getShell, HOME_PARTS, HOME_PATH } from '@/lib/vfs'
import { useDesktop } from '@/state/desktop-store'

type KernelStatus = 'booting' | 'running' | 'exited' | 'error'

/** Alpine userland image served from public/; the kernel reads it lazily with range requests. */
const DISTRO_URL = '/distros/alpine.erofs'
/** Optional Wisp proxy URL for guest networking (apk, curl...). Unset keeps networking off. */
const WISP_URL = import.meta.env.VITE_UNKERNEL_WISP as string | undefined
/** Optional remote Docker daemon URI (e.g. tcp://host:2376 or ssh://user@host) for docker-cli. */
const DOCKER_HOST_ENV = import.meta.env.VITE_UNKERNEL_DOCKER_HOST as string | undefined

export function TerminalApp() {
  const desktop = useDesktop()
  const desktopRef = useRef(desktop)
  desktopRef.current = desktop

  const containerRef = useRef<HTMLDivElement>(null)
  const vmRef = useRef<KernelHandle | null>(null)
  const termRef = useRef<Terminal | null>(null)
  const [bootId, setBootId] = useState(0)
  const [status, setStatus] = useState<KernelStatus>('booting')
  const [statusText, setStatusText] = useState('Checking browser WebAssembly support...')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleInstallDockerCli = useCallback(() => {
    const vm = vmRef.current
    if (!vm || status !== 'running') return
    if (!WISP_URL) {
      termRef.current?.writeln(
        '\r\n\x1b[33m[Docker CLI requires guest networking: set VITE_UNKERNEL_WISP in .env and run `pnpm dev:wisp`.]\x1b[0m',
      )
      return
    }
    vm.write(`${buildDockerCliInstallCommand(DOCKER_HOST_ENV)}\n`)
    termRef.current?.focus()
  }, [status])

  const buildHostCommands = useCallback((): CommandsOption => {
    return {
      neofetch: () => {
        const { profile, themeId } = desktopRef.current
        return [
          `${PROFILE.username}@${PROFILE.hostname} (unkernel)`,
          '----------------------------',
          'Kernel: Linux 7.x (WebAssembly / aarch64 userland)',
          'Host:   Ubuntu Desktop Portfolio (React 19 + Hono)',
          `Mount:  ${HOME_PATH} <-> Desktop Files app (9p)`,
          `Theme:  ${themeId}`,
          `Role:   ${profile.role}`,
          '',
        ].join('\n')
      },
      projects: () =>
        `${PROFILE.projects.map((p) => `• ${p.title} (${p.date}) — ${p.summary}`).join('\n')}\n`,
      ask: async ({ args }) => {
        const q = args.join(' ').trim()
        if (!q) return 'Usage: ask <question about Moon>\n'
        const res = await api.api.chat.$post({ json: { message: q } })
        if (!res.ok) return 'Error: Moon GPT could not answer right now.\n'
        const data = await res.json()
        return `${data.reply}\n`
      },
      stats: async () => {
        const res = await api.api.stats.$get()
        if (!res.ok) return 'Could not load stats.\n'
        const data = await res.json()
        const cfLine = data.codeforces
          ? `Codeforces (@${data.codeforces.handle}): Rating ${data.codeforces.rating} (max ${data.codeforces.maxRating}, ${data.codeforces.rank}) | Solved: ${data.codeforces.solvedCount}`
          : 'Codeforces: unavailable'
        const ghLine = data.github
          ? `GitHub (@${data.github.handle}): ${data.github.publicRepos} repos | ${data.github.stars} stars | ${data.github.followers} followers`
          : 'GitHub: unavailable'
        return `${cfLine}\n${ghLine}\n`
      },
      guestbook: async () => {
        const res = await api.api.guestbook.$get()
        if (!res.ok) return 'Could not load guestbook.\n'
        const data = await res.json()
        if (data.entries.length === 0) return 'Guestbook is empty.\n'
        return `${data.entries
          .slice(0, 5)
          .map((e) => `• ${e.author} (${e.role}): "${e.message}"`)
          .join('\n')}\n`
      },
      theme: ({ args }) => {
        const { themeId, setThemeId, notify } = desktopRef.current
        const arg = args.join(' ').trim()
        const names = COLOR_THEMES.map((t) => `${t.id}${t.id === themeId ? ' (active)' : ''}`).join(
          ', ',
        )
        if (!arg || arg === 'list') return `Themes: ${names}\nUsage: theme <id>\n`
        const match = COLOR_THEMES.find(
          (t) => t.id === arg || t.name.toLowerCase() === arg.toLowerCase(),
        )
        if (!match) return `Theme "${arg}" not found. Available: ${names}\n`
        setThemeId(match.id)
        notify({
          title: 'Theme switched',
          body: `The colour theme is now ${match.name}.`,
          icon: '/themes/Yaru/apps/gnome-control-center.png',
        })
        return `Switched OS theme to ${match.name}.\n`
      },
      open: ({ args }) => {
        const { openApp, authMode } = desktopRef.current
        const arg = args[0] ?? ''
        const target = APPS.find(
          (a) => a.id === arg && Boolean(a.component) && (!a.adminOnly || authMode === 'admin'),
        )
        if (target) {
          openApp(target.id)
          return `Opening "${target.title}"...\n`
        }
        const ids = APPS.filter((a) => a.component && (!a.adminOnly || authMode === 'admin')).map(
          (a) => a.id,
        )
        return arg
          ? `open: unknown app "${arg}". Available: ${ids.join(', ')}\n`
          : `Usage: open <app> — available: ${ids.join(', ')}\n`
      },
    }
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    let vm: KernelHandle | null = null
    let unsubFs: (() => void) | null = null
    const abort = new AbortController()

    const term = new Terminal({
      cursorBlink: true,
      convertEol: false,
      fontFamily: '"Ubuntu Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      fontSize: 13.5,
      lineHeight: 1.25,
      theme: {
        background: '#300a24',
        foreground: '#eeeeec',
        cursor: '#e95420',
        selectionBackground: 'rgba(233, 84, 32, 0.35)',
        black: '#2e3436',
        red: '#cc0000',
        green: '#4e9a06',
        yellow: '#c4a000',
        blue: '#3465a4',
        magenta: '#75507b',
        cyan: '#06989a',
        white: '#d3d7cf',
        brightBlack: '#555753',
        brightRed: '#ef2929',
        brightGreen: '#8ae234',
        brightYellow: '#fce94f',
        brightBlue: '#729fcf',
        brightMagenta: '#ad7fa8',
        brightCyan: '#34e2e2',
        brightWhite: '#eeeeec',
      },
    })
    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(container)
    fitAddon.fit()
    term.focus()
    termRef.current = term

    const onDataDisposable = term.onData((data) => {
      vm?.write(data)
    })

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return
      try {
        fitAddon.fit()
        if (vm && term.cols > 0 && term.rows > 0) {
          vm.resize(term.cols, term.rows)
        }
      } catch {
        // ignore resize errors while hidden
      }
    })
    resizeObserver.observe(container)

    async function boot() {
      setStatus('booting')
      setErrorMsg(null)
      setStatusText('Checking browser WebAssembly support...')

      try {
        const support = await checkSupport()
        if (disposed) return
        if (!support.ok) {
          const reason = support.problems.join('; ') || 'WebAssembly JSPI is not supported.'
          setStatus('error')
          setStatusText('Browser unsupported')
          setErrorMsg(reason)
          term.writeln(`\x1b[31mCannot boot unkernel in this browser:\x1b[0m ${reason}`)
          term.writeln('Use a recent Chrome, Edge, Firefox, or Safari 27+.')
          return
        }

        const homeNode = getNode(getShell().root, HOME_PARTS)
        const memFs = new MemoryFs(homeNode?.type === 'dir' ? vfsDirToFsTree(homeNode) : {})
        unsubFs = memFs.onChange((change) => {
          syncMemoryFsChangeToVfs(change, memFs, HOME_PARTS)
        })

        term.writeln(
          '\x1b[38;5;208mBooting real Linux 7.x kernel (Alpine · apk · WebAssembly)...\x1b[0m',
        )
        term.writeln('\x1b[38;5;208mOnce booted, try: apk add python3 · htop · curl\x1b[0m')

        const handle = await createKernel({
          distro: DISTRO_URL,
          ...(WISP_URL ? { net: wispBackend(WISP_URL) } : {}),
          consoleSize: {
            cols: Math.max(40, term.cols),
            rows: Math.max(12, term.rows),
          },
          mounts: {
            [HOME_PATH]: memFs,
          },
          commands: buildHostCommands(),
          signal: abort.signal,
          onProgress: (p) => {
            if (!disposed) setStatusText(formatBootProgress(p))
          },
          onOutput: (bytes) => {
            if (!disposed) term.write(bytes)
          },
          log: () => {
            // keep browser console clean during normal boot
          },
        })

        if (disposed) {
          void handle.stop()
          return
        }

        vm = handle
        vmRef.current = handle
        setStatus('running')
        setStatusText(`Linux 7.x Wasm · Alpine · ${handle.memoryMiB} MiB · ${HOME_PATH} mounted`)
        handle.resize(Math.max(40, term.cols), Math.max(12, term.rows))
        term.focus()

        void handle.exited.then((res) => {
          if (disposed) return
          setStatus('exited')
          setStatusText(`Kernel exited (${res.kind}, code ${res.code})`)
          term.writeln(
            `\r\n\x1b[33m[Linux kernel exited: ${res.kind} (code ${res.code}). Click Reboot to start again.]\x1b[0m`,
          )
        })
      } catch (err) {
        if (disposed || abort.signal.aborted) return
        const message = err instanceof Error ? err.message : String(err)
        setStatus('error')
        setStatusText('Boot failed')
        setErrorMsg(message)
        term.writeln(`\r\n\x1b[31mBoot failed:\x1b[0m ${message}`)
      }
    }

    void boot()

    return () => {
      disposed = true
      abort.abort()
      unsubFs?.()
      onDataDisposable.dispose()
      resizeObserver.disconnect()
      if (vm) {
        void vm.stop()
        vm = null
      }
      vmRef.current = null
      termRef.current = null
      term.dispose()
    }
  }, [bootId, buildHostCommands])

  return (
    <div className="flex h-full w-full flex-col bg-ub-aubergine-dark">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-black/25 px-3 py-1.5 text-xs text-white/75">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              status === 'running'
                ? 'bg-emerald-400'
                : status === 'booting'
                  ? 'animate-pulse bg-amber-400'
                  : status === 'error'
                    ? 'bg-rose-500'
                    : 'bg-white/40'
            }`}
          />
          <span className="truncate font-mono">{statusText}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleInstallDockerCli}
            disabled={status !== 'running'}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[11px] text-white/90 transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            title={
              WISP_URL
                ? 'Enable Alpine community repo and install docker-cli'
                : 'Set VITE_UNKERNEL_WISP in .env to enable guest networking for apk'
            }
          >
            <Container className="h-3 w-3" />
            Install Docker CLI
          </button>
          <button
            type="button"
            onClick={() => setBootId((n) => n + 1)}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[11px] text-white/90 transition hover:bg-white/20 cursor-pointer"
            title="Reboot Linux kernel"
          >
            <RotateCcw className="h-3 w-3" />
            Reboot
          </button>
        </div>
      </div>

      {errorMsg ? (
        <div className="border-b border-rose-500/30 bg-rose-950/50 px-3 py-1.5 text-xs text-rose-200">
          {errorMsg}
        </div>
      ) : null}

      <div ref={containerRef} className="min-h-0 flex-1 overflow-hidden p-1.5" />
    </div>
  )
}
