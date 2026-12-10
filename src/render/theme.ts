export const CARD = { width: 1080, height: 1920, side: 96, top: 380, bottom: 1420, footer: 1530 } as const

export const INK = '#0d1117'
export const SURFACE = '#161b22'
export const BORDER = '#30363d'
export const FG = '#e6edf3'
export const MUTED = '#8b949e'

export type FontRole = 'display' | 'text' | 'mono'

const LATIN: Record<FontRole, string> = { display: '"Hubot Sans Variable"', text: '"Mona Sans Variable"', mono: '"Monaspace Neon"' }

const SCRIPTS: Record<string, string> = {
  zh: '"PingFang SC", "Noto Sans CJK SC", "Noto Sans SC", "Microsoft YaHei"',
  ja: '"Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic"',
}

const stacks = (script?: string): Record<FontRole, string> => ({
  display: [LATIN.display, script, 'system-ui', 'sans-serif'].filter(Boolean).join(', '),
  text: [LATIN.text, script, 'system-ui', 'sans-serif'].filter(Boolean).join(', '),
  mono: [LATIN.mono, script, 'ui-monospace', 'monospace'].filter(Boolean).join(', '),
})

export const FONT = stacks()

export const applyScript = (locale: string) => Object.assign(FONT, stacks(SCRIPTS[locale]))

export type Palette = {
  low: string
  mid: string
  high: string
  accent: string
}

export const PALETTES = {
  violet: { low: '#0e4429', mid: '#26a641', high: '#39d353', accent: '#3fb950' },
  moss: { low: '#0e4429', mid: '#26a641', high: '#39d353', accent: '#3fb950' },
  ember: { low: '#5a2400', mid: '#db6d28', high: '#ffa657', accent: '#f0883e' },
  coral: { low: '#5c0e0e', mid: '#da3633', high: '#ff7b72', accent: '#ff7b72' },
  tide: { low: '#0d2d6b', mid: '#1f6feb', high: '#79c0ff', accent: '#58a6ff' },
  orchid: { low: '#2f1760', mid: '#8957e5', high: '#d2a8ff', accent: '#bc8cff' },
  ice: { low: '#0b3a4a', mid: '#1b7c83', high: '#56d4dd', accent: '#39c5cf' },
  gold: { low: '#3b2300', mid: '#9e6a03', high: '#f2cc60', accent: '#e3b341' },
  rose: { low: '#4b0d33', mid: '#bf4b8a', high: '#ff9bce', accent: '#f778ba' },
} satisfies Record<string, Palette>

export type PaletteId = keyof typeof PALETTES

const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))

export const mixHex = (from: string, to: string, amount: number): string => {
  const a = channels(from)
  const b = channels(to)
  const mixed = a.map((value, index) => Math.round(value + ((b[index] ?? value) - value) * amount))
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

export const ramp = (palette: Palette, amount: number): string =>
  amount < 0.5 ? mixHex(palette.low, palette.mid, amount * 2) : mixHex(palette.mid, palette.high, amount * 2 - 1)

export const mixPalette = (from: Palette, to: Palette, amount: number): Palette => ({
  low: mixHex(from.low, to.low, amount),
  mid: mixHex(from.mid, to.mid, amount),
  high: mixHex(from.high, to.high, amount),
  accent: mixHex(from.accent, to.accent, amount),
})

export const alpha = (hex: string, amount: number): string => {
  const [r, g, b] = channels(hex)
  return `rgba(${r}, ${g}, ${b}, ${amount})`
}
