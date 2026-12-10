import { portraitFor } from '../mascot/reactions'
import { layoutSlide } from '../render/layout'
import { PALETTES } from '../render/theme'
import type { Slide } from '../story/slides'
import type { Wrapped } from '../wrapped/types'
import type { Frame } from './frame'

export const frameOf = (slide: Slide, wrapped: Wrapped, buddy: boolean): Frame => ({
  ops: layoutSlide(slide),
  palette: PALETTES[slide.palette],
  days: wrapped.calendar.days,
  handle: wrapped.user.login,
  year: wrapped.year,
  buddy: buddy ? portraitFor(slide.id, wrapped) : undefined,
})

export const videoNameOf = (wrapped: Wrapped) => `gh-wrapped-${wrapped.user.login}-${wrapped.year}`

export const videoKeyOf = (wrapped: Wrapped, locale: string, buddy: boolean) => `${wrapped.user.login}:${locale}:${buddy ? 'buddy' : 'plain'}`
