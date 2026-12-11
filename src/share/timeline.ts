export const FPS = 24
export const SLIDE_SECONDS = 3.5
export const LAST_SECONDS = 5
export const TRANSITION_SECONDS = 0.5

const SLIDE_FRAMES = Math.round(SLIDE_SECONDS * FPS)
const TRANSITION_FRAMES = Math.round(TRANSITION_SECONDS * FPS)

export type Beat = { index: number; seconds: number; fade: number }

export const durationOf = (slides: number) => Math.max(0, slides - 1) * SLIDE_SECONDS + LAST_SECONDS

export const framesOf = (slides: number) => Math.round(durationOf(slides) * FPS)

export const beatOf = (frame: number, slides: number): Beat => {
  const index = Math.min(slides - 1, Math.floor(frame / SLIDE_FRAMES))
  const local = frame - index * SLIDE_FRAMES
  const fading = index < slides - 1 ? local - (SLIDE_FRAMES - TRANSITION_FRAMES) : 0
  return { index, seconds: local / FPS, fade: Math.max(0, fading) / TRANSITION_FRAMES }
}
