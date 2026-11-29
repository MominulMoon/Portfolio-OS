import { useEffect, useState } from 'react'
import { Cpu, Globe, HardDrive, Monitor, Wifi } from 'lucide-react'

interface ExtendedNavigator extends Navigator {
  deviceMemory?: number
  connection?: {
    effectiveType?: string
    downlink?: number
  }
  getBattery?: () => Promise<{ level: number; charging: boolean }>
}

interface VisitorSystemInfo {
  os: string
  browser: string
  cores: string
  memory: string
  gpu: string
  screenRes: string
  viewport: string
  pixelRatio: string
  language: string
  timezone: string
  network: string
  battery: string
}

function detectOs(ua: string): string {
  if (/Windows NT 10/i.test(ua)) return 'Windows 10 / 11'
  if (/Windows/i.test(ua)) return 'Windows'
  if (/Mac OS X/i.test(ua)) return 'macOS'
  if (/Android/i.test(ua)) return 'Android'
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS'
  if (/Linux/i.test(ua)) return 'Linux'
  return navigator.platform || 'Unknown OS'
}

function detectBrowser(ua: string): string {
  if (/Edg\//i.test(ua)) return 'Microsoft Edge'
  if (/OPR\//i.test(ua)) return 'Opera'
  if (/Firefox\//i.test(ua)) return 'Mozilla Firefox'
  if (/Chrome\//i.test(ua)) return 'Google Chrome'
  if (/Safari\//i.test(ua)) return 'Apple Safari'
  return 'Unknown Browser'
}

function detectGpu(): string {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl')
    if (!gl || !(gl instanceof WebGLRenderingContext)) return 'Unavailable'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    if (!ext) return String(gl.getParameter(gl.RENDERER) ?? 'WebGL Enabled')
    return String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? 'Unavailable')
  } catch {
    return 'Unavailable'
  }
}

function readSnapshot(batteryText: string): VisitorSystemInfo {
  const nav = navigator as ExtendedNavigator
  const ua = nav.userAgent
  const conn = nav.connection
  const networkParts = [
    nav.onLine ? 'Online' : 'Offline',
    conn?.effectiveType ? conn.effectiveType.toUpperCase() : null,
    conn?.downlink ? `${conn.downlink} Mbps` : null,
  ].filter(Boolean)

  return {
    os: detectOs(ua),
    browser: detectBrowser(ua),
    cores: nav.hardwareConcurrency ? `${nav.hardwareConcurrency} logical cores` : 'Unavailable',
    memory: nav.deviceMemory ? `${nav.deviceMemory} GB (approx.)` : 'Restricted by browser',
    gpu: detectGpu(),
    screenRes: `${window.screen.width} × ${window.screen.height} (${window.screen.colorDepth}-bit)`,
    viewport: `${window.innerWidth} × ${window.innerHeight}`,
    pixelRatio: `${window.devicePixelRatio}x`,
    language: nav.language || 'Unknown',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown',
    network: networkParts.join(' · '),
    battery: batteryText,
  }
}

export function SystemInfoSection() {
  const [batteryText, setBatteryText] = useState('Not exposed by browser')
  const [info, setInfo] = useState<VisitorSystemInfo>(() => readSnapshot('Checking...'))

  useEffect(() => {
    const nav = navigator as ExtendedNavigator
    let mounted = true

    if (nav.getBattery) {
      nav
        .getBattery()
        .then((bat) => {
          if (!mounted) return
          const pct = Math.round(bat.level * 100)
          setBatteryText(`${pct}% (${bat.charging ? 'Charging' : 'On Battery'})`)
        })
        .catch(() => {
          if (mounted) setBatteryText('Not exposed by browser')
        })
    } else {
      setBatteryText('Not exposed by browser')
    }

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    function refresh() {
      setInfo(readSnapshot(batteryText))
    }
    refresh()
    window.addEventListener('resize', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    return () => {
      window.removeEventListener('resize', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
    }
  }, [batteryText])

  const hardwareRows = [
    { label: 'Operating System', value: info.os },
    { label: 'Browser', value: info.browser },
    { label: 'Processor', value: info.cores },
    { label: 'Memory (RAM)', value: info.memory },
    { label: 'Graphics (GPU)', value: info.gpu },
  ]

  const displayRows = [
    { label: 'Screen Resolution', value: info.screenRes },
    { label: 'Window Viewport', value: info.viewport },
    { label: 'Pixel Scale', value: info.pixelRatio },
  ]

  const environmentRows = [
    { label: 'Network', value: info.network },
    { label: 'Battery', value: info.battery },
    { label: 'Timezone', value: info.timezone },
    { label: 'Language', value: info.language },
  ]

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-black/25 p-4">
        <img
          src="/themes/Yaru/status/cof_orange_hex.svg"
          alt="Ubuntu System"
          className="size-14 shrink-0"
        />
        <div>
          <h2 className="text-base font-semibold text-white">Your System Information</h2>
          <p className="text-xs text-muted-foreground">
            Live hardware and browser profile detected from your device
          </p>
        </div>
      </div>

      <InfoGroup title="Hardware & OS" icon={Cpu} rows={hardwareRows} />
      <InfoGroup title="Display" icon={Monitor} rows={displayRows} />
      <InfoGroup title="Network & Locale" icon={Wifi} rows={environmentRows} />

      <div className="flex items-center justify-between rounded-lg border border-white/10 bg-black/20 px-3.5 py-2.5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <HardDrive className="size-3.5 text-ub-orange" />
          Read locally in your browser (never sent to any server)
        </span>
        <span className="inline-flex items-center gap-1">
          <Globe className="size-3.5" />
          Ubuntu Portfolio OS
        </span>
      </div>
    </div>
  )
}

function InfoGroup({
  title,
  icon: Icon,
  rows,
}: {
  title: string
  icon: typeof Cpu
  rows: Array<{ label: string; value: string }>
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-black/20">
      <div className="flex items-center gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-semibold text-ub-orange">
        <Icon className="size-3.5" />
        <span>{title}</span>
      </div>
      <div className="divide-y divide-white/10">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-col gap-0.5 px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <span className="text-muted-foreground shrink-0">{row.label}</span>
            <span className="font-mono text-foreground sm:text-right break-all">{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
