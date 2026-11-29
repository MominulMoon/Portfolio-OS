export interface ColorTheme {
  id: string
  name: string
  description: string
  accent: string
  surface: string
  titlebar: string
  bar: string
  terminalBg: string
}

export const COLOR_THEMES: ColorTheme[] = [
  {
    id: 'ubuntu-orange',
    name: 'Ubuntu Yaru',
    description: 'Classic Ubuntu orange with dark charcoal',
    accent: '#e95420',
    surface: '#333333',
    titlebar: '#201f1f',
    bar: '#111111',
    terminalBg: '#2c001e',
  },
  {
    id: 'cyber-cyan',
    name: 'Cyber Cyan',
    description: 'Electric cyan accent on deep midnight',
    accent: '#06b6d4',
    surface: '#162032',
    titlebar: '#0f172a',
    bar: '#090f1d',
    terminalBg: '#0b1526',
  },
  {
    id: 'emerald-mint',
    name: 'Emerald Mint',
    description: 'Fresh emerald green on dark slate',
    accent: '#10b981',
    surface: '#1b2824',
    titlebar: '#131d1a',
    bar: '#0b1210',
    terminalBg: '#0d1c17',
  },
  {
    id: 'royal-violet',
    name: 'Royal Violet',
    description: 'Vibrant purple with aubergine tones',
    accent: '#8b5cf6',
    surface: '#251e35',
    titlebar: '#1a1426',
    bar: '#110d1a',
    terminalBg: '#1b112c',
  },
  {
    id: 'rose-crimson',
    name: 'Rose Crimson',
    description: 'Warm crimson accent on obsidian',
    accent: '#f43f5e',
    surface: '#2b1e23',
    titlebar: '#1e1418',
    bar: '#120b0e',
    terminalBg: '#210f16',
  },
  {
    id: 'amber-gold',
    name: 'Amber Gold',
    description: 'Golden amber on warm graphite',
    accent: '#f59e0b',
    surface: '#2c2822',
    titlebar: '#1f1c18',
    bar: '#14120f',
    terminalBg: '#201a11',
  },
]

export function applyColorTheme(themeId: string) {
  const theme = COLOR_THEMES.find((t) => t.id === themeId) ?? COLOR_THEMES[0]
  const root = document.documentElement
  root.style.setProperty('--ub-accent', theme.accent)
  root.style.setProperty('--ub-surface', theme.surface)
  root.style.setProperty('--ub-titlebar', theme.titlebar)
  root.style.setProperty('--ub-bar', theme.bar)
  root.style.setProperty('--ub-terminal-bg', theme.terminalBg)
  root.style.setProperty('--primary', theme.accent)
  root.style.setProperty('--ring', theme.accent)
}
