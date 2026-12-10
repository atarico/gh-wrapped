import { deliver, type Delivery } from './deliver'
import { paintFrame, shaderFrame, surface, toBlob, type Frame } from './frame'

export type CardInput = Frame & { name: string }

export const renderCard = async (input: Frame): Promise<Blob> => {
  const canvas = surface()
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const image = await shaderFrame(input.palette)
  paintFrame(ctx, input, image)
  image?.close()
  return toBlob(canvas)
}

export const shareCard = async (input: CardInput): Promise<Delivery> =>
  deliver(new File([await renderCard(input)], `git2026-${input.name}.png`, { type: 'image/png' }))
