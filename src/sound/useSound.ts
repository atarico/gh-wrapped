import { useCallback, useEffect, useRef, useState } from 'react'

const KEY = 'gh-wrapped:sound'
const VOLUME = 0.45
const FADE = 900

const remembered = (): boolean => {
  try {
    return localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

const remember = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    return
  }
}

const createPlayer = (file: string) => {
  const audio = Object.assign(new Audio(file), { loop: true, volume: 0, preload: 'none' })
  let frame = 0

  const fade = (target: number, done?: () => void) => {
    cancelAnimationFrame(frame)
    const from = audio.volume
    const started = performance.now()
    const step = (now: number) => {
      const amount = Math.min(1, Math.max(0, (now - started) / FADE))
      audio.volume = from + (target - from) * amount
      if (amount < 1) frame = requestAnimationFrame(step)
      else done?.()
    }
    frame = requestAnimationFrame(step)
  }

  return {
    start: () => audio.play().then(() => fade(VOLUME), () => undefined),
    stop: () => fade(0, () => audio.pause()),
    hold: () => audio.pause(),
    dispose: () => {
      cancelAnimationFrame(frame)
      audio.pause()
      audio.removeAttribute('src')
    },
  }
}

export const useSound = (file: string) => {
  const [on, setOn] = useState(remembered)
  const player = useRef<ReturnType<typeof createPlayer> | null>(null)
  const wanted = useRef(on)

  useEffect(() => {
    const made = createPlayer(file)
    player.current = made
    const resume = () => {
      if (wanted.current && !document.hidden) made.start()
    }
    const onVisibility = () => (document.hidden ? made.hold() : resume())
    addEventListener('pointerdown', resume, { once: true })
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      removeEventListener('pointerdown', resume)
      document.removeEventListener('visibilitychange', onVisibility)
      made.dispose()
    }
  }, [file])

  const toggle = useCallback(() => {
    const next = !wanted.current
    wanted.current = next
    remember(next)
    setOn(next)
    if (next) player.current?.start()
    else player.current?.stop()
  }, [])

  return { on, toggle }
}
