import { fitPortrait, paintPortrait, type Portrait } from '../mascot/portrait'
import { bottomOf, type Op } from '../render/layout'
import { paintBackdrop, paintFooter, paintOps } from '../render/paint'
import { CARD, mixPalette, type Palette } from '../render/theme'

const CLAWD = { cell: 5, floor: CARD.footer + 16, side: 28, clearance: 18 }

export type Frame = { ops: Op[]; palette: Palette; days: readonly number[]; handle: string; year: number; clawd?: Portrait }

export type Backdrop = { image: CanvasImageSource | null; palette: Palette }

export type Moment = { seconds?: number; fade?: number; next?: Backdrop }

export const surface = () => {
  const canvas = document.createElement('canvas')
  canvas.width = CARD.width
  canvas.height = CARD.height
  return canvas
}

export const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the card'))), 'image/png'),
  )

const ease = (amount: number) => 1 - (1 - amount) ** 3

const paintLayer = (ctx: CanvasRenderingContext2D, { image, palette }: Backdrop, days: readonly number[]) => {
  if (image) ctx.drawImage(image, 0, 0, CARD.width, CARD.height)
  else paintBackdrop(ctx, palette, days)
}

export const paintFrame = (ctx: CanvasRenderingContext2D, frame: Frame, image: CanvasImageSource | null, { seconds, fade = 0, next }: Moment = {}) => {
  const blend = ease(fade)
  paintLayer(ctx, { image, palette: frame.palette }, frame.days)
  if (next && blend > 0) {
    ctx.save()
    ctx.globalAlpha = blend
    paintLayer(ctx, next, frame.days)
    ctx.restore()
  }
  ctx.save()
  ctx.globalAlpha = 1 - fade
  paintOps(ctx, frame.ops, frame.palette, seconds)
  ctx.restore()
  const footer = paintFooter(ctx, next ? mixPalette(frame.palette, next.palette, blend) : frame.palette, frame.handle, frame.year)
  const room = { left: footer.left + CLAWD.side, right: footer.right - CLAWD.side, top: bottomOf(frame.ops) + CLAWD.clearance, floor: CLAWD.floor }
  const fitted = frame.clawd && fitPortrait(frame.clawd, room, CLAWD.cell)
  if (!fitted) return
  ctx.save()
  ctx.globalAlpha = 1 - fade
  paintPortrait(ctx, fitted.portrait, fitted.left, CLAWD.floor, CLAWD.cell)
  ctx.restore()
}
