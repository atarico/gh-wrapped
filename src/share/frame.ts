import { fitPortrait, paintPortrait, type Portrait } from '../mascot/portrait'
import { easeOut } from '../render/ease'
import { bottomOf, type Op } from '../render/layout'
import { paintBackdrop, paintFooter, paintOps } from '../render/paint'
import { CARD, mixPalette, type Palette } from '../render/theme'

const BUDDY = { cell: 5, floor: CARD.footer + 16, side: 28, clearance: 18 }

export type Frame = { ops: Op[]; palette: Palette; days: readonly number[]; handle: string; year: number; host: string; buddy?: Portrait }

export type Backdrop = { image: CanvasImageSource | null; palette: Palette }

type Moment = { seconds?: number; fade?: number; next?: Backdrop }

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

const paintLayer = (ctx: CanvasRenderingContext2D, { image, palette }: Backdrop, days: readonly number[]) => {
  if (image) ctx.drawImage(image, 0, 0, CARD.width, CARD.height)
  else paintBackdrop(ctx, palette, days)
}

export const paintFrame = (ctx: CanvasRenderingContext2D, frame: Frame, image: CanvasImageSource | null, { seconds, fade = 0, next }: Moment = {}) => {
  const blend = easeOut(fade)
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
  const footer = paintFooter(ctx, next ? mixPalette(frame.palette, next.palette, blend) : frame.palette, frame.handle, frame.year, frame.host)
  const room = { left: footer.left + BUDDY.side, right: footer.right - BUDDY.side, top: bottomOf(frame.ops) + BUDDY.clearance, floor: BUDDY.floor }
  const fitted = frame.buddy && fitPortrait(frame.buddy, room, BUDDY.cell)
  if (!fitted) return
  ctx.save()
  ctx.globalAlpha = 1 - fade
  paintPortrait(ctx, fitted.portrait, fitted.left, BUDDY.floor, BUDDY.cell)
  ctx.restore()
}
