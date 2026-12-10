import { DOMAIN } from '../project'
import { fontOf, type Op, type Tone } from './layout'
import { CARD, FONT, INK, alpha, type Palette } from './theme'
import { paintVisual } from './visuals'

const STAGGER = 0.16
const RISE = 0.7
const DRIFT = 28
const SETTLED = 10

const TONES: Record<Tone, (palette: Palette) => string> = {
  accent: (palette) => palette.accent,
  soft: (palette) => alpha(palette.accent, 0.78),
  bright: () => '#f4f4f5',
  muted: () => 'rgba(244, 244, 245, 0.5)',
}

const easeOut = (amount: number) => 1 - (1 - Math.min(1, Math.max(0, amount))) ** 3

export const paintOps = (ctx: CanvasRenderingContext2D, ops: Op[], palette: Palette, seconds = SETTLED) => {
  for (const op of ops) {
    const local = seconds - op.order * STAGGER
    const shown = easeOut(local / RISE)
    if (shown <= 0) continue
    ctx.save()
    ctx.globalAlpha *= shown
    ctx.translate(0, (1 - shown) * DRIFT)
    if (op.kind === 'text') {
      ctx.font = fontOf(op)
      ctx.letterSpacing = `${op.tracking}px`
      ctx.textAlign = op.align
      ctx.textBaseline = 'middle'
      ctx.fillStyle = TONES[op.tone](palette)
      ctx.fillText(op.text, op.x, op.y)
    } else if (op.kind === 'rule') {
      ctx.fillStyle = alpha(palette.accent, 0.3)
      ctx.fillRect(op.x, op.y - 1, op.width, 2)
    } else {
      paintVisual(ctx, op, palette, Math.max(0, local) / 1.4)
    }
    ctx.restore()
  }
}

export const paintFooter = (ctx: CanvasRenderingContext2D, palette: Palette, handle: string, year: number) => {
  const signature = `@${handle} · ${year}`
  ctx.save()
  ctx.textBaseline = 'middle'
  ctx.font = `800 30px ${FONT.display}`
  ctx.letterSpacing = '-0.5px'
  ctx.fillStyle = palette.accent
  ctx.textAlign = 'left'
  ctx.fillText(DOMAIN, CARD.side, CARD.footer)
  const left = CARD.side + ctx.measureText(DOMAIN).width
  ctx.font = `500 28px ${FONT.mono}`
  ctx.letterSpacing = '0px'
  ctx.fillStyle = alpha(palette.accent, 0.7)
  ctx.textAlign = 'right'
  ctx.fillText(signature, CARD.width - CARD.side, CARD.footer)
  const right = CARD.width - CARD.side - ctx.measureText(signature).width
  ctx.restore()
  return { left, right }
}

export const paintStillBackdrop = (ctx: CanvasRenderingContext2D, palette: Palette) => {
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, CARD.width, CARD.height)
  const bands = [palette.low, palette.mid, palette.high, palette.mid, palette.low]
  for (const centre of [0, CARD.height]) {
    for (let ring = 0; ring < 4; ring++) {
      const radius = 760 - ring * 170
      const glow = ctx.createRadialGradient(CARD.width / 2, centre, radius * 0.72, CARD.width / 2, centre, radius)
      bands.forEach((tint, index) => glow.addColorStop(index / (bands.length - 1), alpha(tint, index === 0 || index === 4 ? 0 : 0.9)))
      ctx.save()
      ctx.translate(CARD.width / 2, centre)
      ctx.scale(1, 0.62)
      ctx.translate(-CARD.width / 2, -centre)
      ctx.fillStyle = glow
      ctx.fillRect(0, centre - radius, CARD.width, radius * 2)
      ctx.restore()
    }
  }
}
