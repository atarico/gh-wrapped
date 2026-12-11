import { fontOf, type Op, type PanelOp, type TextOp, type Tone } from './layout'
import { BORDER, CARD, FG, FONT, INK, MUTED, SURFACE, alpha, ramp, type Palette } from './theme'
import { paintVisual, revealedAt } from './visuals'

const STAGGER = 0.16
const RISE = 0.7
const DRIFT = 28
const SETTLED = 10
const REVEAL = 1.4
const CHIP = { pad: 22, height: 1.7, fill: 0.1, stroke: 0.45 }
const PANEL_RADIUS = 24
const GRID = { cell: 32, pitch: 40, rows: 7, margin: 44, radius: 7, fade: 0.78 }
const MARK = { cell: 12, gap: 4, radius: 3, levels: [1, 3, 4, 0, 2, 3, 1, 0, 2] }
const FOOTER = { size: 26, gap: 18 }
const SUBTLE = '#6e7681'
const QUARTILES = [0.25, 0.5, 0.75]

const TONES: Record<Tone, (palette: Palette) => string> = {
  accent: (palette) => palette.accent,
  soft: () => MUTED,
  bright: () => FG,
  muted: () => SUBTLE,
}

const easeOut = (amount: number) => 1 - (1 - Math.min(1, Math.max(0, amount))) ** 3

const levelColor = (palette: Palette, level: number) => (level === 0 ? SURFACE : ramp(palette, (level - 1) / 3))

const paintText = (ctx: CanvasRenderingContext2D, op: TextOp, palette: Palette) => {
  const color = TONES[op.tone](palette)
  ctx.font = fontOf(op)
  ctx.letterSpacing = `${op.tracking}px`
  ctx.textAlign = op.align
  ctx.textBaseline = 'middle'
  if (op.chip) {
    const height = op.size * CHIP.height
    ctx.beginPath()
    ctx.roundRect(op.x, op.y - height / 2, ctx.measureText(op.text).width + CHIP.pad * 2, height, height / 2)
    ctx.fillStyle = alpha(color, CHIP.fill)
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = alpha(color, CHIP.stroke)
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.fillText(op.text, op.chip ? op.x + CHIP.pad : op.x, op.y)
}

const paintPanel = (ctx: CanvasRenderingContext2D, op: PanelOp) => {
  ctx.beginPath()
  ctx.roundRect(op.x, op.y, op.width, op.height, PANEL_RADIUS)
  ctx.fillStyle = SURFACE
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = BORDER
  ctx.stroke()
}

export const paintOps = (ctx: CanvasRenderingContext2D, ops: Op[], palette: Palette, seconds = SETTLED) => {
  for (const op of ops) {
    const local = seconds - op.order * STAGGER
    const shown = easeOut(local / RISE)
    if (shown <= 0) continue
    ctx.save()
    ctx.globalAlpha *= shown
    ctx.translate(0, (1 - shown) * DRIFT)
    if (op.kind === 'text') paintText(ctx, op, palette)
    else if (op.kind === 'panel') paintPanel(ctx, op)
    else if (op.kind === 'rule') {
      ctx.fillStyle = BORDER
      ctx.fillRect(op.x, op.y - 1, op.width, 2)
    } else paintVisual(ctx, op, palette, Math.max(0, local) / REVEAL)
    ctx.restore()
  }
}

export const settleOf = (ops: Op[]) =>
  Math.max(0, ...ops.map((op) => op.order * STAGGER + Math.max(RISE, op.kind === 'visual' ? revealedAt(op.visual) * REVEAL : 0)))

export const MARK_SIZE = MARK.cell * 3 + MARK.gap * 2

export const paintMark = (ctx: CanvasRenderingContext2D, palette: Palette, left: number, top: number) => {
  MARK.levels.forEach((level, index) => {
    ctx.beginPath()
    ctx.roundRect(left + (index % 3) * (MARK.cell + MARK.gap), top + Math.floor(index / 3) * (MARK.cell + MARK.gap), MARK.cell, MARK.cell, MARK.radius)
    ctx.fillStyle = levelColor(palette, level)
    ctx.fill()
  })
}

export const paintFooter = (ctx: CanvasRenderingContext2D, palette: Palette, handle: string, year: number) => {
  const signature = `@${handle} · ${year}`
  const host = location.host
  const start = CARD.side + MARK_SIZE + FOOTER.gap
  ctx.save()
  paintMark(ctx, palette, CARD.side, CARD.footer - MARK_SIZE / 2)
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${FOOTER.size}px ${FONT.mono}`
  ctx.letterSpacing = '0px'
  ctx.fillStyle = FG
  ctx.textAlign = 'left'
  ctx.fillText(host, start, CARD.footer)
  const left = start + ctx.measureText(host).width
  ctx.font = `500 ${FOOTER.size}px ${FONT.mono}`
  ctx.fillStyle = MUTED
  ctx.textAlign = 'right'
  ctx.fillText(signature, CARD.width - CARD.side, CARD.footer)
  const right = CARD.width - CARD.side - ctx.measureText(signature).width
  ctx.restore()
  return { left, right }
}

const levelsOf = (days: readonly number[]) => {
  const active = days.filter((count) => count > 0).sort((a, b) => a - b)
  const limits = QUARTILES.map((share) => active[Math.floor(share * (active.length - 1))] ?? 0)
  return (count: number) => (count > 0 ? 1 + limits.filter((limit) => count > limit).length : 0)
}

export const paintBackdrop = (ctx: CanvasRenderingContext2D, palette: Palette, days: readonly number[]) => {
  const level = levelsOf(days)
  const weeks = Math.floor(CARD.width / GRID.pitch)
  const left = (CARD.width - weeks * GRID.pitch + GRID.pitch - GRID.cell) / 2
  const band = GRID.rows * GRID.pitch
  ctx.save()
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, CARD.width, CARD.height)
  for (const [half, top, inner] of [
    [0, GRID.margin, GRID.rows - 1],
    [1, CARD.height - GRID.margin - band + GRID.pitch - GRID.cell, 0],
  ] as const) {
    for (let week = 0; week < weeks; week++) {
      for (let row = 0; row < GRID.rows; row++) {
        const count = days[(half * weeks + week) * GRID.rows + row] ?? 0
        ctx.globalAlpha = 1 - (1 - Math.abs(row - inner) / (GRID.rows - 1)) * GRID.fade
        ctx.beginPath()
        ctx.roundRect(left + week * GRID.pitch, top + row * GRID.pitch, GRID.cell, GRID.cell, GRID.radius)
        ctx.fillStyle = levelColor(palette, level(count))
        ctx.fill()
      }
    }
  }
  ctx.restore()
}
