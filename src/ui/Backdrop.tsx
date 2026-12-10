import { useEffect, useRef } from 'react'
import { paintBackdrop } from '../render/paint'
import { CARD, mixPalette, type Palette } from '../render/theme'

const FADE = 900
const SEED = 2026
const DEMO_DAYS = 378
const QUIET = 3
const WEEK = 7
const BUSIEST = 9
const MULTIPLIER = 1103515245
const INCREMENT = 12345
const MODULUS = 2147483648

const ease = (amount: number) => 1 - (1 - amount) ** 3

export const demoDays = (): number[] => {
  let state = SEED
  return Array.from({ length: DEMO_DAYS }, () => {
    state = (state * MULTIPLIER + INCREMENT) % MODULUS
    return state % WEEK < QUIET ? 0 : state % BUSIEST
  })
}

export function Backdrop({ palette, days }: { palette: Palette; days: readonly number[] }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const shown = useRef(palette)

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const from = shown.current
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const amount = Math.min(1, (now - start) / FADE)
      shown.current = mixPalette(from, palette, ease(amount))
      paintBackdrop(ctx, shown.current, days)
      if (amount < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [palette, days])

  return <canvas ref={canvas} className="layer" width={CARD.width} height={CARD.height} aria-hidden />
}
