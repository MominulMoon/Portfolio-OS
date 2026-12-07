import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Cpu,
  Database,
  FolderOpen,
  HardDrive,
  RefreshCw,
  Square,
  Trash2,
  Wifi,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { APPS } from '@/config/apps'
import { api } from '@/lib/api'
import { emptyTrash, mutateShell, useShell, type FsNode } from '@/lib/vfs'
import { useDesktop } from '@/state/desktop-store'

type MonitorTab = 'processes' | 'resources' | 'filesystems'

interface MemoryInfo {
  usedMB: number
  limitMB: number
}

interface HealthSample {
  latencyMs: number
  database: 'connected' | 'disconnected' | 'unreachable'
  timestamp: string
}

interface PerfWithMemory extends Performance {
  memory?: {
    usedJSHeapSize: number
    totalJSHeapSize: number
    jsHeapSizeLimit: number
  }
}

function stablePid(seed: string): number {
  let hash = 1000
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 8900
  }
  return 1100 + hash
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function measureVfs(node: FsNode): { files: number; dirs: number; bytes: number } {
  if (node.type === 'file') {
    return { files: 1, dirs: 0, bytes: new Blob([node.content]).size }
  }
  let files = 0
  let dirs = 1
  let bytes = 0
  for (const child of Object.values(node.children)) {
    const sub = measureVfs(child)
    files += sub.files
    dirs += sub.dirs
    bytes += sub.bytes
  }
  return { files, dirs, bytes }
}

function readLocalStorageStats(): {
  totalBytes: number
  entries: Array<{ key: string; bytes: number }>
} {
  try {
    const entries: Array<{ key: string; bytes: number }> = []
    let totalBytes = 0
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (!key) continue
      const val = window.localStorage.getItem(key) ?? ''
      const bytes = (key.length + val.length) * 2
      totalBytes += bytes
      entries.push({ key, bytes })
    }
    entries.sort((a, b) => b.bytes - a.bytes)
    return { totalBytes, entries }
  } catch {
    return { totalBytes: 0, entries: [] }
  }
}

function LiveChart({
  values,
  maxY,
  color,
  unit,
  label,
}: {
  values: number[]
  maxY: number
  color: string
  unit: string
  label: string
}) {
  const w = 320
  const h = 76
  const pad = 4
  const safeMax = Math.max(1, maxY, ...values)
  const points = values.map((v, idx) => {
    const x = values.length <= 1 ? w - pad : pad + (idx / (values.length - 1)) * (w - pad * 2)
    const y = pad + (1 - Math.min(1, v / safeMax)) * (h - pad * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const latest = values[values.length - 1] ?? 0
  const areaPoints =
    points.length > 1 ? `${pad},${h - pad} ${points.join(' ')} ${w - pad},${h - pad}` : ''

  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-medium text-white">{label}</span>
        <span className="font-mono font-semibold" style={{ color }}>
          {latest} {unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full" role="img">
        <title>{label}</title>
        <line x1={0} y1={h * 0.25} x2={w} y2={h * 0.25} stroke="rgba(255,255,255,0.06)" />
        <line x1={0} y1={h * 0.5} x2={w} y2={h * 0.5} stroke="rgba(255,255,255,0.06)" />
        <line x1={0} y1={h * 0.75} x2={w} y2={h * 0.75} stroke="rgba(255,255,255,0.06)" />
        {areaPoints ? <polygon points={areaPoints} fill={color} fillOpacity="0.14" /> : null}
        {points.length > 1 ? (
          <polyline
            points={points.join(' ')}
            fill="none"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
      </svg>
    </div>
  )
}

export function SystemMonitorApp() {
  const {
    openWindows,
    focusedWindowId,
    minimizedWindows,
    maximizedWindows,
    focusApp,
    closeApp,
    openApp,
    notify,
  } = useDesktop()
  const shell = useShell()

  const [tab, setTab] = useState<MonitorTab>('processes')
  const [fpsHistory, setFpsHistory] = useState<number[]>([60])
  const [memory, setMemory] = useState<MemoryInfo | null>(null)
  const [domNodes, setDomNodes] = useState(0)
  const [healthHistory, setHealthHistory] = useState<HealthSample[]>([])
  const [pinging, setPinging] = useState(false)

  // Measure live FPS + memory + DOM count
  useEffect(() => {
    let frames = 0
    let rafId = 0
    let lastTick = performance.now()

    const loop = (now: number) => {
      frames += 1
      const elapsed = now - lastTick
      if (elapsed >= 1000) {
        const fps = Math.round((frames * 1000) / elapsed)
        setFpsHistory((prev) => [...prev.slice(-29), fps])
        frames = 0
        lastTick = now

        const perfMem = (performance as PerfWithMemory).memory
        if (perfMem && perfMem.jsHeapSizeLimit > 0) {
          setMemory({
            usedMB: Math.round((perfMem.usedJSHeapSize / (1024 * 1024)) * 10) / 10,
            limitMB: Math.round(perfMem.jsHeapSizeLimit / (1024 * 1024)),
          })
        }
        setDomNodes(document.getElementsByTagName('*').length)
      }
      rafId = window.requestAnimationFrame(loop)
    }

    rafId = window.requestAnimationFrame(loop)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  const pingHealth = useCallback(async () => {
    setPinging(true)
    const start = performance.now()
    try {
      const res = await api.api.health.$get()
      const latencyMs = Math.max(1, Math.round(performance.now() - start))
      if (!res.ok) {
        setHealthHistory((prev) => [
          ...prev.slice(-24),
          { latencyMs, database: 'unreachable', timestamp: new Date().toISOString() },
        ])
        return
      }
      const data = await res.json()
      setHealthHistory((prev) => [
        ...prev.slice(-24),
        {
          latencyMs,
          database: data.database === 'connected' ? 'connected' : 'disconnected',
          timestamp: data.timestamp,
        },
      ])
    } catch {
      const latencyMs = Math.max(1, Math.round(performance.now() - start))
      setHealthHistory((prev) => [
        ...prev.slice(-24),
        { latencyMs, database: 'unreachable', timestamp: new Date().toISOString() },
      ])
    } finally {
      setPinging(false)
    }
  }, [])

  useEffect(() => {
    void pingHealth()
    const timer = window.setInterval(() => void pingHealth(), 6000)
    return () => window.clearInterval(timer)
  }, [pingHealth])

  const vfsStats = useMemo(() => measureVfs(shell.root), [shell.root])
  const storageStats = useMemo(() => {
    // Re-read whenever shell changes so localStorage size stays fresh.
    void shell
    return readLocalStorageStats()
  }, [shell])

  const runningApps = openWindows
    .map((id) => APPS.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))

  const latestHealth = healthHistory[healthHistory.length - 1] ?? null
  const latencyValues = healthHistory.map((h) => h.latencyMs)
  const storageQuotaBytes = 5 * 1024 * 1024
  const storagePercent = Math.min(100, (storageStats.totalBytes / storageQuotaBytes) * 100)

  function handleEndProcess(id: string, title: string) {
    closeApp(id)
    notify({
      title: 'Process ended',
      body: `${title} (PID ${stablePid(id)}) was terminated.`,
      icon: '/themes/Yaru/apps/system-monitor.svg',
    })
  }

  function handleEmptyTrash() {
    mutateShell((s) => emptyTrash(s))
    notify({
      title: 'Trash emptied',
      body: 'Virtual filesystem trash cleared.',
      icon: '/themes/Yaru/system/user-trash-full.png',
      sound: 'success',
    })
  }

  return (
    <div className="flex h-full w-full flex-col bg-[#18181b] text-foreground">
      {/* Header tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#222226] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <img
            src="/themes/Yaru/apps/system-monitor.svg"
            alt="System Monitor"
            className="size-6 rounded"
          />
          <span className="text-xs font-semibold text-white">System Monitor</span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5 text-xs">
          {(
            [
              { id: 'processes', label: 'Processes', icon: Activity },
              { id: 'resources', label: 'Resources', icon: Cpu },
              { id: 'filesystems', label: 'File Systems', icon: HardDrive },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition cursor-pointer ${
                tab === id ? 'bg-ub-orange text-white' : 'text-foreground/75 hover:text-white'
              }`}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="window-scroll flex-1 overflow-y-auto p-4">
        {tab === 'processes' ? (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {runningApps.length} user app{runningApps.length === 1 ? '' : 's'} running · 3
                system daemons
              </span>
              <span className="font-mono">{fpsHistory[fpsHistory.length - 1] ?? 60} FPS</span>
            </div>

            <div className="overflow-hidden rounded-xl border border-white/10 bg-black/25">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-white/[0.04] text-[11px] text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-2 font-medium">Process Name</th>
                    <th className="px-3 py-2 font-medium">PID</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3.5 py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {runningApps.map((app) => {
                    const isMin = Boolean(minimizedWindows[app.id])
                    const isMax = Boolean(maximizedWindows[app.id])
                    const isFocused = focusedWindowId === app.id && !isMin
                    const statusLabel = isMin
                      ? 'Minimized'
                      : isMax
                        ? 'Fullscreen'
                        : isFocused
                          ? 'Focused'
                          : 'Running'
                    const statusClass = isMin
                      ? 'bg-white/10 text-muted-foreground'
                      : isFocused
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-sky-500/20 text-sky-300'

                    return (
                      <tr key={app.id} className="hover:bg-white/[0.03]">
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <img src={app.icon} alt={app.title} className="size-4 object-contain" />
                            <span className="font-medium text-white">{app.title}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-muted-foreground">
                          {stablePid(app.id)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${statusClass}`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => focusApp(app.id)}
                              className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-foreground/90 transition hover:bg-white/15 cursor-pointer"
                            >
                              Focus
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEndProcess(app.id, app.title)}
                              className="inline-flex items-center gap-1 rounded-md border border-red-500/35 bg-red-500/15 px-2 py-1 text-[11px] text-red-300 transition hover:bg-red-500/25 cursor-pointer"
                            >
                              <Square className="size-2.5 fill-current" />
                              End
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}

                  {[
                    { name: 'ubuntu-desktop-shell', pid: 1, status: 'Active' },
                    { name: 'vfs-storage-daemon', pid: 42, status: 'Active' },
                    {
                      name: 'hono-api-gateway',
                      pid: 3001,
                      status:
                        latestHealth?.database === 'connected'
                          ? 'DB Connected'
                          : latestHealth?.database === 'disconnected'
                            ? 'DB Offline'
                            : 'Checking...',
                    },
                  ].map((svc) => (
                    <tr key={svc.name} className="text-muted-foreground">
                      <td className="px-3.5 py-2 font-mono text-[11px]">{svc.name}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{svc.pid}</td>
                      <td className="px-3 py-2">
                        <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px]">
                          {svc.status}
                        </span>
                      </td>
                      <td className="px-3.5 py-2 text-right text-[10px] opacity-60">system</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'resources' ? (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                <div className="text-[11px] text-muted-foreground">Frame Rate</div>
                <div className="mt-1 font-mono text-lg font-bold text-emerald-400">
                  {fpsHistory[fpsHistory.length - 1] ?? 60} FPS
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                <div className="text-[11px] text-muted-foreground">
                  {memory ? 'JS Heap Used' : 'DOM Nodes'}
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-sky-400">
                  {memory ? `${memory.usedMB} MB` : domNodes.toLocaleString()}
                </div>
                {memory ? (
                  <div className="text-[10px] text-muted-foreground">
                    of {memory.limitMB} MB limit
                  </div>
                ) : null}
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Wifi className="size-3" />
                  API Latency
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-amber-400">
                  {latestHealth ? `${latestHealth.latencyMs} ms` : '—'}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Database className="size-3" />
                  PostgreSQL
                </div>
                <div
                  className={`mt-1 text-sm font-semibold capitalize ${
                    latestHealth?.database === 'connected'
                      ? 'text-emerald-400'
                      : latestHealth?.database === 'disconnected'
                        ? 'text-amber-400'
                        : 'text-red-400'
                  }`}
                >
                  {latestHealth?.database ?? 'Checking...'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <LiveChart
                values={fpsHistory}
                maxY={65}
                color="#10b981"
                unit="FPS"
                label="Compositor Frame Rate"
              />
              <LiveChart
                values={latencyValues.length > 0 ? latencyValues : [0]}
                maxY={200}
                color="#f59e0b"
                unit="ms"
                label="Hono API Round-Trip (/api/health)"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-xs">
              <div className="text-muted-foreground">
                DOM Elements: <span className="font-mono text-white">{domNodes}</span> · Open
                Windows: <span className="font-mono text-white">{openWindows.length}</span>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void pingHealth()}
                disabled={pinging}
                className="h-7 gap-1.5 text-xs"
              >
                <RefreshCw className={`size-3 ${pinging ? 'animate-spin' : ''}`} />
                Ping API
              </Button>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                <div className="text-[11px] text-muted-foreground">VFS Files</div>
                <div className="mt-1 font-mono text-lg font-bold text-white">{vfsStats.files}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                <div className="text-[11px] text-muted-foreground">Directories</div>
                <div className="mt-1 font-mono text-lg font-bold text-white">{vfsStats.dirs}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                <div className="text-[11px] text-muted-foreground">VFS Content</div>
                <div className="mt-1 font-mono text-lg font-bold text-sky-400">
                  {formatBytes(vfsStats.bytes)}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                <div className="text-[11px] text-muted-foreground">Items in Trash</div>
                <div className="mt-1 font-mono text-lg font-bold text-amber-400">
                  {shell.trash.length}
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-white/10 bg-black/25 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-white">Browser Storage (/dev/localStorage)</h3>
                  <p className="text-[11px] text-muted-foreground">
                    {formatBytes(storageStats.totalBytes)} used of ~5.00 MB typical quota (
                    {storagePercent.toFixed(2)}%)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => openApp('files')}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <FolderOpen className="size-3.5" />
                    Open Files
                  </Button>
                  {shell.trash.length > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleEmptyTrash}
                      className="h-7 gap-1.5 text-xs text-red-300 hover:bg-red-500/15 hover:text-red-200"
                    >
                      <Trash2 className="size-3.5" />
                      Empty Trash
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-ub-orange transition-all"
                  style={{ width: `${Math.max(1, storagePercent)}%` }}
                />
              </div>

              <div className="divide-y divide-white/5 pt-1">
                {storageStats.entries.length === 0 ? (
                  <p className="py-2 text-muted-foreground">No localStorage keys saved yet.</p>
                ) : (
                  storageStats.entries.slice(0, 8).map((entry) => (
                    <div
                      key={entry.key}
                      className="flex items-center justify-between py-1.5 font-mono text-[11px]"
                    >
                      <span className="truncate text-foreground/90">{entry.key}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {formatBytes(entry.bytes)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
