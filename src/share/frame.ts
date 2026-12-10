import { createRendererFromJSON } from 'shaders/core'
import { fitPortrait, paintPortrait, type Portrait } from '../mascot/portrait'
import { bottomOf, type Op } from '../render/layout'
import { paintFooter, paintOps, paintStillBackdrop } from '../render/paint'
import { CARD, mixPalette, type Palette } from '../render/theme'
import { Echo } from '../scene/echo'
import { scenePreset } from '../scene/preset'

const MOMENT = 6
const CLAWD = { cell: 5, floor: CARD.footer + 16, side: 28, clearance: 18 }

export type Frame = { ops: Op[]; palette: Palette; handle: string; year: number; clawd?: Portrait }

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

export const shaderFrame = async (palette: Palette): Promise<ImageBitmap | null> => {
  const canvas = surface()
  const renderer = createRendererFromJSON(scenePreset(palette), { components: [Echo] })
  try {
    await renderer.initialize(canvas)
    if (renderer.getFailureReason()) return null
    await renderer.renderFrame({ deltaSeconds: MOMENT, waitForGpu: false })
    return await createImageBitmap(await toBlob(canvas))
  } catch {
    return null
  } finally {
    renderer.dispose()
  }
}

const ease = (amount: number) => 1 - (1 - amount) ** 3

const paintBackdrop = (ctx: CanvasRenderingContext2D, { image, palette }: Backdrop) => {
  if (image) ctx.drawImage(image, 0, 0, CARD.width, CARD.height)
  else paintStillBackdrop(ctx, palette)
}

export const paintFrame = (ctx: CanvasRenderingContext2D, frame: Frame, image: CanvasImageSource | null, { seconds, fade = 0, next }: Moment = {}) => {
  const blend = ease(fade)
  paintBackdrop(ctx, { image, palette: frame.palette })
  if (next && blend > 0) {
    ctx.save()
    ctx.globalAlpha = blend
    paintBackdrop(ctx, next)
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
