import { deliver, type Delivery } from './deliver'
import { paintFrame, surface, toBlob, type Frame } from './frame'

export type CardInput = Frame & { name: string }

export const renderCard = (input: Frame): Promise<Blob> => {
  const canvas = surface()
  paintFrame(canvas.getContext('2d') as CanvasRenderingContext2D, input, null)
  return toBlob(canvas)
}

export const shareCard = async (input: CardInput): Promise<Delivery> =>
  deliver(new File([await renderCard(input)], `gh-wrapped-${input.name}.png`, { type: 'image/png' }))
