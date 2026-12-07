import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { PROFILE } from '@/config/profile'

const AboutApp = lazy(() =>
  import('@/components/apps/AboutApp').then((m) => ({ default: m.AboutApp })),
)
const AdminApp = lazy(() =>
  import('@/components/apps/AdminApp').then((m) => ({ default: m.AdminApp })),
)
const CalcApp = lazy(() =>
  import('@/components/apps/CalcApp').then((m) => ({ default: m.CalcApp })),
)
const ChromeApp = lazy(() =>
  import('@/components/apps/ChromeApp').then((m) => ({ default: m.ChromeApp })),
)
const ContactApp = lazy(() =>
  import('@/components/apps/ContactApp').then((m) => ({ default: m.ContactApp })),
)
const FilesApp = lazy(() =>
  import('@/components/apps/FilesApp').then((m) => ({ default: m.FilesApp })),
)
const GuestbookApp = lazy(() =>
  import('@/components/apps/GuestbookApp').then((m) => ({ default: m.GuestbookApp })),
)
const MoonGptApp = lazy(() =>
  import('@/components/apps/MoonGptApp').then((m) => ({ default: m.MoonGptApp })),
)
const MoonKartApp = lazy(() =>
  import('@/components/apps/MoonKartApp').then((m) => ({ default: m.MoonKartApp })),
)
const MotionApp = lazy(() =>
  import('@/components/apps/MotionApp').then((m) => ({ default: m.MotionApp })),
)
const SettingsApp = lazy(() =>
  import('@/components/apps/SettingsApp').then((m) => ({ default: m.SettingsApp })),
)
const SpotifyApp = lazy(() =>
  import('@/components/apps/SpotifyApp').then((m) => ({ default: m.SpotifyApp })),
)
const StatsApp = lazy(() =>
  import('@/components/apps/StatsApp').then((m) => ({ default: m.StatsApp })),
)
const SystemMonitorApp = lazy(() =>
  import('@/components/apps/SystemMonitorApp').then((m) => ({ default: m.SystemMonitorApp })),
)
const TerminalApp = lazy(() =>
  import('@/components/apps/TerminalApp').then((m) => ({ default: m.TerminalApp })),
)
const TrashApp = lazy(() =>
  import('@/components/apps/TrashApp').then((m) => ({ default: m.TrashApp })),
)
const VsCodeApp = lazy(() =>
  import('@/components/apps/VsCodeApp').then((m) => ({ default: m.VsCodeApp })),
)

export interface AppDefinition {
  id: string
  title: string
  icon: string
  favourite: boolean
  desktopShortcut: boolean
  adminOnly?: boolean
  externalUrl?: string
  component?: LazyExoticComponent<ComponentType>
}

export const APPS: AppDefinition[] = [
  {
    id: 'chrome',
    title: 'Google Chrome',
    icon: '/themes/Yaru/apps/chrome.png',
    favourite: true,
    desktopShortcut: true,
    component: ChromeApp,
  },
  {
    id: 'calc',
    title: 'Calc',
    icon: '/themes/Yaru/apps/calc.png',
    favourite: true,
    desktopShortcut: false,
    component: CalcApp,
  },
  {
    id: 'about',
    title: `About ${PROFILE.firstName}`,
    icon: '/themes/Yaru/system/user-home.png',
    favourite: true,
    desktopShortcut: true,
    component: AboutApp,
  },
  {
    id: 'moon-gpt',
    title: 'M',
    icon: '/themes/Yaru/apps/moon-gpt.svg',
    favourite: true,
    desktopShortcut: true,
    component: MoonGptApp,
  },
  {
    id: 'motion',
    title: 'Motion',
    icon: '/themes/Yaru/apps/motion.svg',
    favourite: true,
    desktopShortcut: true,
    component: MotionApp,
  },
  {
    id: 'stats',
    title: 'Stats',
    icon: '/themes/Yaru/apps/stats.svg',
    favourite: true,
    desktopShortcut: true,
    component: StatsApp,
  },
  {
    id: 'system-monitor',
    title: 'System Monitor',
    icon: '/themes/Yaru/apps/system-monitor.svg',
    favourite: true,
    desktopShortcut: true,
    component: SystemMonitorApp,
  },
  {
    id: 'files',
    title: 'Files',
    icon: '/themes/Yaru/system/folder.png',
    favourite: true,
    desktopShortcut: false,
    component: FilesApp,
  },
  {
    id: 'guestbook',
    title: 'Guestbook',
    icon: '/themes/Yaru/apps/guestbook.svg',
    favourite: false,
    desktopShortcut: true,
    component: GuestbookApp,
  },
  {
    id: 'moon-kart',
    title: 'Kart Royale',
    icon: '/themes/Yaru/apps/moon-kart.svg',
    favourite: true,
    desktopShortcut: true,
    component: MoonKartApp,
  },
  {
    id: 'vscode',
    title: 'Visual Studio Code',
    icon: '/themes/Yaru/apps/vscode.png',
    favourite: true,
    desktopShortcut: false,
    component: VsCodeApp,
  },
  {
    id: 'terminal',
    title: 'Terminal',
    icon: '/themes/Yaru/apps/bash.png',
    favourite: true,
    desktopShortcut: false,
    component: TerminalApp,
  },
  {
    id: 'spotify',
    title: 'Spotify',
    icon: '/themes/Yaru/apps/spotify.png',
    favourite: true,
    desktopShortcut: false,
    component: SpotifyApp,
  },
  {
    id: 'settings',
    title: 'Settings',
    icon: '/themes/Yaru/apps/gnome-control-center.png',
    favourite: true,
    desktopShortcut: false,
    component: SettingsApp,
  },
  {
    id: 'trash',
    title: 'Trash',
    icon: '/themes/Yaru/system/user-trash-full.png',
    favourite: false,
    desktopShortcut: true,
    component: TrashApp,
  },
  {
    id: 'contact',
    title: 'Contact Me',
    icon: '/themes/Yaru/apps/gedit.png',
    favourite: false,
    desktopShortcut: true,
    component: ContactApp,
  },
  {
    id: 'github',
    title: 'GitHub',
    icon: '/themes/Yaru/apps/github.png',
    favourite: false,
    desktopShortcut: true,
    externalUrl: PROFILE.githubUrl,
  },
  {
    id: 'admin',
    title: 'Admin Studio',
    icon: '/themes/Yaru/apps/admin.svg',
    favourite: true,
    desktopShortcut: true,
    adminOnly: true,
    component: AdminApp,
  },
]
