import type { ArchetypeId } from '../wrapped/types'
import { easeOut } from './ease'
import { imageOf } from './images'
import type { VisualOp } from './layout'
import { FONT, alpha, ramp, type Palette } from './theme'

type Frame = { ctx: CanvasRenderingContext2D; x: number; y: number; width: number; height: number; palette: Palette; reveal: number }

const TURN = Math.PI * 2
const GRID = 7
const LEVELS = 4
const MIDDLE = (GRID - 1) / 2
const LAST_DAY = 365

type Wave = { speed: number; spread: number }

const WAVES = {
  emblem: { speed: 1.8, spread: 4.3 },
  clock: { speed: 1.6, spread: 60 },
  year: { speed: 2.2, spread: 300 },
  months: { speed: 1.8, spread: 16 },
  avatar: { speed: 1.5, spread: 1 },
  badges: { speed: 2, spread: 5 },
} satisfies Record<string, Wave>

const popOf = (reveal: number, { speed, spread }: Wave, place = 0) => easeOut(reveal * speed - place / spread)

const doneAt = ({ speed, spread }: Wave, last = 0) => (1 + last / spread) / speed

const hash = (column: number, row: number) => {
  const value = Math.sin(column * 127.1 + row * 311.7) * 43758.5453
  return value - Math.floor(value)
}

const within = (column: number, row: number, cx: number, cy: number, radius: number) =>
  Math.hypot(column - cx, row - cy) <= radius

const CHECK = new Set(['1,3', '2,4', '3,5', '4,4', '5,3', '6,2', '5,2', '4,3', '2,5', '3,4'])

const PATTERNS: Record<ArchetypeId, (column: number, row: number) => number> = {
  starter: (column, row) => {
    const seed = hash(column, row)
    return seed > 0.72 ? 4 : seed > 0.5 ? 2 : seed > 0.22 ? 1 : 0
  },
  finisher: (column, row) => Math.max(0, 4 - Math.max(Math.abs(column - 3), Math.abs(row - 3))),
  night: (column, row) => (within(column, row, 3, 3, 3.2) && !within(column, row, 4.4, 2.2, 2.7) ? 4 : hash(column, row) > 0.86 ? 2 : 0),
  weekender: (_, row) => (row === 0 || row === GRID - 1 ? 4 : 1),
  reviewer: (column, row) => (CHECK.has(`${column},${row}`) ? 4 : 1),
  gardener: (column, row) => 2 + Math.round(1 + Math.sin(column * 0.9 + row * 0.6)),
}

const paintEmblem = ({ ctx, x, y, width: size, palette, reveal }: Frame, archetype: ArchetypeId) => {
  const cell = size / GRID
  const tile = cell * 0.8
  const pattern = PATTERNS[archetype]
  for (let row = 0; row < GRID; row++) {
    for (let column = 0; column < GRID; column++) {
      const level = Math.min(LEVELS, pattern(column, row))
      const pop = popOf(reveal, WAVES.emblem, Math.hypot(column - MIDDLE, row - MIDDLE))
      if (pop <= 0) continue
      const side = tile * (0.6 + 0.4 * pop)
      const left = x + column * cell + (cell - side) / 2
      const top = y + row * cell + (cell - side) / 2
      ctx.save()
      ctx.globalAlpha *= pop
      ctx.fillStyle = level === 0 ? 'rgba(255, 255, 255, 0.07)' : ramp(palette, level / LEVELS)
      ctx.shadowColor = level >= 3 ? alpha(ramp(palette, level / LEVELS), 0.7) : 'transparent'
      ctx.shadowBlur = level >= 3 ? cell * 0.5 : 0
      ctx.beginPath()
      ctx.roundRect(left, top, side, side, side * 0.24)
      ctx.fill()
      ctx.restore()
    }
  }
}

const paintClock = ({ ctx, x, y, width: size, palette, reveal }: Frame, hours: number[], peak: number, dial: string[]) => {
  const cx = x + size / 2
  const cy = y + size / 2
  const inner = size * 0.27
  const reachable = size * 0.5 - inner - 8
  const most = Math.max(1, ...hours)

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineWidth = size * 0.04
  hours.forEach((value, hour) => {
    const angle = (hour / 24) * TURN - Math.PI / 2
    const weight = value / most
    const grow = popOf(reveal, WAVES.clock, hour)
    const length = 6 + reachable * weight * grow
    const tint = hour === peak ? palette.high : ramp(palette, 0.15 + weight * 0.6)
    ctx.strokeStyle = tint
    ctx.shadowColor = hour === peak ? alpha(palette.high, 0.8) : 'transparent'
    ctx.shadowBlur = hour === peak ? 36 : 0
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner)
    ctx.lineTo(cx + Math.cos(angle) * (inner + length), cy + Math.sin(angle) * (inner + length))
    ctx.stroke()
  })
  ctx.restore()

  ctx.save()
  ctx.font = `500 24px ${FONT.mono}`
  ctx.fillStyle = alpha(palette.accent, 0.55)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  dial.forEach((label, index) => {
    const angle = (index / 4) * TURN - Math.PI / 2
    const radius = inner - 54
    ctx.fillText(label, cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
  })
  ctx.restore()
}

const MONTH_COLUMNS = 4
const MONTH_ROWS = 3
const WEEKS = 6
const LABEL = 36
const WEEK = 7

const levelOf = (count: number, ranked: number[]) => {
  if (count === 0 || ranked.length === 0) return 0
  const below = ranked.findIndex((value) => value >= count)
  return Math.min(LEVELS, 1 + Math.floor(((below < 0 ? ranked.length : below) / ranked.length) * LEVELS))
}

const paintYear = ({ ctx, x, y, width, height, palette, reveal }: Frame, year: number, days: number[], months: string[]) => {
  const blockWidth = width / MONTH_COLUMNS
  const blockHeight = height / MONTH_ROWS
  const cell = Math.min((blockWidth - 28) / WEEK, (blockHeight - LABEL - 12) / WEEKS)
  const inset = (blockWidth - cell * WEEK) / 2
  const tile = cell * 0.82
  const ranked = days.filter((value) => value > 0).sort((a, b) => a - b)

  months.forEach((label, month) => {
    const left = x + (month % MONTH_COLUMNS) * blockWidth + inset
    const top = y + Math.floor(month / MONTH_COLUMNS) * blockHeight
    const lead = new Date(Date.UTC(year, month, 1)).getUTCDay()
    const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
    const start = Math.round((Date.UTC(year, month, 1) - Date.UTC(year, 0, 1)) / 86_400_000)

    ctx.save()
    ctx.font = `500 22px ${FONT.mono}`
    ctx.fillStyle = alpha(palette.accent, 0.6)
    ctx.textBaseline = 'middle'
    ctx.fillText(label, left, top + 14)
    ctx.restore()

    for (let day = 0; day < length; day++) {
      const index = start + day
      const slot = lead + day
      const level = levelOf(days[index] ?? 0, ranked)
      const pop = popOf(reveal, WAVES.year, index)
      if (pop <= 0) continue
      ctx.save()
      ctx.globalAlpha *= pop
      ctx.fillStyle = level === 0 ? 'rgba(255, 255, 255, 0.1)' : ramp(palette, level / LEVELS)
      ctx.beginPath()
      ctx.roundRect(left + (slot % WEEK) * cell, top + LABEL + Math.floor(slot / WEEK) * cell, tile, tile, tile * 0.26)
      ctx.fill()
      ctx.restore()
    }
  })
}

const paintMonths = ({ ctx, x, y, width, height, palette, reveal }: Frame, totals: number[], peak: number, months: string[]) => {
  const slot = width / totals.length
  const bar = slot * 0.62
  const floor = y + height - 48
  const tallest = floor - y
  const most = Math.max(1, ...totals)

  totals.forEach((value, month) => {
    const grow = popOf(reveal, WAVES.months, month)
    const size = Math.max(bar, tallest * (value / most) * grow)
    const left = x + month * slot + (slot - bar) / 2
    ctx.save()
    ctx.fillStyle = month === peak ? palette.high : value === 0 ? 'rgba(255, 255, 255, 0.1)' : ramp(palette, 0.1 + (value / most) * 0.6)
    ctx.shadowColor = month === peak ? alpha(palette.high, 0.7) : 'transparent'
    ctx.shadowBlur = month === peak ? 40 : 0
    ctx.beginPath()
    ctx.roundRect(left, floor - size, bar, size, bar / 2)
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.font = `500 24px ${FONT.mono}`
    ctx.fillStyle = alpha(palette.accent, month === peak ? 1 : 0.55)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(months[month] ?? '', left + bar / 2, y + height - 14)
    ctx.restore()
  })
}

const paintAvatar = ({ ctx, x, y, width: size, palette, reveal }: Frame, url: string) => {
  const image = imageOf(url)
  const radius = (size / 2) * (0.9 + 0.1 * popOf(reveal, WAVES.avatar))
  const cx = x + size / 2
  const cy = y + size / 2
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius - 10, 0, TURN)
  ctx.clip()
  if (image) ctx.drawImage(image, cx - radius, cy - radius, radius * 2, radius * 2)
  else {
    ctx.fillStyle = alpha(palette.accent, 0.2)
    ctx.fill()
  }
  ctx.restore()
  ctx.save()
  ctx.lineWidth = 6
  ctx.strokeStyle = palette.accent
  ctx.shadowColor = alpha(palette.mid, 0.9)
  ctx.shadowBlur = 40
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, TURN)
  ctx.stroke()
  ctx.restore()
}

const paintLogo = ({ ctx, x, y, width: size, palette }: Frame, url: string) => {
  const image = imageOf(url)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, size, size, size * 0.24)
  ctx.clip()
  ctx.fillStyle = alpha(palette.accent, 0.18)
  ctx.fill()
  if (image) ctx.drawImage(image, x, y, size, size)
  ctx.restore()
}

const SHELF_COLUMNS = 3

const paintBadges = ({ ctx, x, y, width, palette, reveal }: Frame, items: { url: string; tier: number }[]) => {
  const slot = width / SHELF_COLUMNS
  const size = slot * 0.7
  const rows = Math.ceil(items.length / SHELF_COLUMNS)
  items.forEach((item, index) => {
    const row = Math.floor(index / SHELF_COLUMNS)
    const inRow = row === rows - 1 ? items.length - row * SHELF_COLUMNS : SHELF_COLUMNS
    const left = x + (width - inRow * slot) / 2 + (index % SHELF_COLUMNS) * slot + (slot - size) / 2
    const top = y + row * 250
    const pop = popOf(reveal, WAVES.badges, index)
    const image = imageOf(item.url)
    if (pop <= 0) return
    ctx.save()
    ctx.globalAlpha *= pop
    const shown = size * (0.8 + 0.2 * pop)
    if (image) ctx.drawImage(image, left + (size - shown) / 2, top + (size - shown) / 2, shown, shown)
    if (item.tier > 1) {
      ctx.font = `600 30px ${FONT.mono}`
      ctx.fillStyle = palette.accent
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`x${item.tier}`, left + size / 2, top + size + 28)
    }
    ctx.restore()
  })
}

type Visual = VisualOp['visual']

type Kind<K extends Visual['kind']> = Extract<Visual, { kind: K }>

const VISUALS: { [K in Visual['kind']]: { paint: (frame: Frame, visual: Kind<K>) => void; revealedAt: (visual: Kind<K>) => number } } = {
  clock: {
    paint: (frame, visual) => paintClock(frame, visual.hours, visual.peak, visual.dial),
    revealedAt: (visual) => doneAt(WAVES.clock, visual.hours.length - 1),
  },
  avatar: { paint: (frame, visual) => paintAvatar(frame, visual.url), revealedAt: () => doneAt(WAVES.avatar) },
  badges: {
    paint: (frame, visual) => paintBadges(frame, visual.items),
    revealedAt: (visual) => doneAt(WAVES.badges, visual.items.length - 1),
  },
  logo: { paint: (frame, visual) => paintLogo(frame, visual.url), revealedAt: () => 0 },
  months: {
    paint: (frame, visual) => paintMonths(frame, visual.totals, visual.peak, visual.months),
    revealedAt: (visual) => doneAt(WAVES.months, visual.totals.length - 1),
  },
  year: {
    paint: (frame, visual) => paintYear(frame, visual.year, visual.days, visual.months),
    revealedAt: () => doneAt(WAVES.year, LAST_DAY),
  },
  emblem: {
    paint: (frame, visual) => paintEmblem(frame, visual.archetype),
    revealedAt: () => doneAt(WAVES.emblem, Math.hypot(MIDDLE, MIDDLE)),
  },
}

export const paintVisual = (ctx: CanvasRenderingContext2D, op: VisualOp, palette: Palette, reveal: number) => {
  const frame = { ctx, x: op.x, y: op.y, width: op.width, height: op.height, palette, reveal }
  const { paint } = VISUALS[op.visual.kind] as { paint: (frame: Frame, visual: Visual) => void }
  paint(frame, op.visual)
}

export const revealedAt = (visual: Visual) => (VISUALS[visual.kind] as { revealedAt: (visual: Visual) => number }).revealedAt(visual)
