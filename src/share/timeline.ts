export const FPS = 24
export const SLIDE_SECONDS = 3.5
export const LAST_SECONDS = 5
export const TRANSITION_SECONDS = 0.5
const HOLD_SECONDS = 1

const SLIDE_FRAMES = Math.round(SLIDE_SECONDS * FPS)
const TRANSITION_FRAMES = Math.round(TRANSITION_SECONDS * FPS)
const HOLD_FRAMES = HOLD_SECONDS * FPS

export type Beat = { index: number; seconds: number; fade: number }

export type Shot = { frame: number; count: number }

export const durationOf = (slides: number) => Math.max(0, slides - 1) * SLIDE_SECONDS + LAST_SECONDS

export const framesOf = (slides: number) => Math.round(durationOf(slides) * FPS)

export const beatOf = (frame: number, slides: number): Beat => {
  const index = Math.min(slides - 1, Math.floor(frame / SLIDE_FRAMES))
  const local = frame - index * SLIDE_FRAMES
  const fading = index < slides - 1 ? local - (SLIDE_FRAMES - TRANSITION_FRAMES) : 0
  return { index, seconds: local / FPS, fade: Math.max(0, fading) / TRANSITION_FRAMES }
}

export const shotsOf = (slides: number, still: (beat: Beat) => boolean): Shot[] => {
  const shots: Shot[] = []
  let holding = -1
  for (let frame = 0; frame < framesOf(slides); frame++) {
    const beat = beatOf(frame, slides)
    const steady = still(beat)
    const last = shots.at(-1)
    if (last && steady && holding === beat.index && last.count < HOLD_FRAMES) last.count += 1
    else shots.push({ frame, count: 1 })
    holding = steady ? beat.index : -1
  }
  return shots
}
