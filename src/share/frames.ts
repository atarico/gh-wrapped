import { portraitFor } from '../mascot/reactions'
import { layoutSlide } from '../render/layout'
import { PALETTES } from '../render/theme'
import type { Slide } from '../story/slides'
import type { Wrapped } from '../wrapped/types'
import type { Frame } from './frame'
import type { VideoInput } from './video'

export const frameOf = (slide: Slide, wrapped: Wrapped, buddy: boolean): Frame => ({
  ops: layoutSlide(slide),
  palette: PALETTES[slide.palette],
  days: wrapped.calendar.days,
  handle: wrapped.user.login,
  host: location.host,
  year: wrapped.year,
  buddy: buddy ? portraitFor(slide.id, wrapped) : undefined,
})

const videoNameOf = (wrapped: Wrapped) => `gh-wrapped-${wrapped.user.login}-${wrapped.year}`

export const videoKeyOf = (wrapped: Wrapped, locale: string, buddy: boolean) => `${wrapped.user.login}:${locale}:${buddy ? 'buddy' : 'plain'}`

export const videoInputOf = (slides: Slide[], wrapped: Wrapped, buddy: boolean): VideoInput => ({
  frames: slides.map((item) => frameOf(item, wrapped, buddy)),
  name: videoNameOf(wrapped),
})
