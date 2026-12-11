import {
  annoyed,
  calm as quiet,
  cheer,
  done,
  idleRound,
  isStill,
  love,
  poseAt,
  sad,
  searching,
  sleep,
  startle,
  walk,
  work,
  WALK,
  type Pose,
  type Script,
  type Step,
} from './acts'
import { bodyMarkup, emoteMarkup, flagMarkup, type Face } from './sprite'

const part = <T extends Element>(root: Element, selector: string, kind: new () => T): T => {
  const found = root.querySelector(selector)
  if (!(found instanceof kind)) throw new Error(`Companion markup is missing ${selector}`)
  return found
}

export type Cue = 'greet' | 'work' | 'search' | 'done' | 'sad' | Step[]

const OUTSIDE = -0.4
const CENTRE = 0.5
const ENTRANCE = WALK * 2.2
const DROWSY_MS = 45_000
const POKES_MS = 1_800
const POKES_TO_ANNOY = 4

export class Companion {
  private readonly root: HTMLElement
  private readonly home: number
  private readonly calm: boolean
  private readonly sprite: Element
  private readonly flag: Element
  private readonly emote: HTMLElement
  private readonly body: HTMLElement
  private queue: Step[] = []
  private script: Script | null = null
  private started = 0
  private frame = 0
  private timer = 0
  private drowsy = 0
  private x = OUTSIDE
  private heading: 1 | -1 = 1
  private gaze: -1 | 0 | 1 = 0
  private pose: Pose | null = null
  private drawn = { look: '', flag: '', emote: '', transform: '', search: '' }
  private resting: 'idle' | 'work' | 'search' = 'idle'
  private busy = false
  private entered = false
  private asleep = false
  private active = performance.now()
  private pokes: number[] = []

  constructor(root: HTMLElement, home: number) {
    this.root = root
    this.home = home
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.body = part(root, '.buddy-body', HTMLElement)
    this.sprite = part(root, '.buddy-sprite', Element)
    this.flag = part(root, '.buddy-flag', Element)
    this.emote = part(root, '.buddy-emote', HTMLElement)
    this.body.addEventListener('pointerdown', this.onPoke)
    addEventListener('pointermove', this.onPointer, { passive: true })
    addEventListener('pointerdown', this.onActivity, { passive: true })
    addEventListener('keydown', this.onActivity)
    this.drowsy = window.setInterval(this.checkDrowsy, 5_000)
  }

  dispose() {
    this.stop()
    clearInterval(this.drowsy)
    this.body.removeEventListener('pointerdown', this.onPoke)
    removeEventListener('pointermove', this.onPointer)
    removeEventListener('pointerdown', this.onActivity)
    removeEventListener('keydown', this.onActivity)
  }

  cue(cue: Cue) {
    this.asleep = false
    this.resting = cue === 'work' || cue === 'search' ? cue : 'idle'
    if (cue === 'work') return this.play([work(8, true)], CENTRE)
    if (cue === 'search') return this.play([searching], CENTRE)
    if (cue === 'done') return this.play([done])
    if (cue === 'greet') return this.play([cheer])
    if (cue === 'sad') return this.play([sad])
    this.play(cue)
  }

  private play(steps: Step[], place?: number) {
    const to = place ?? (this.entered ? undefined : this.home)
    const speed = this.entered ? WALK : ENTRANCE
    this.entered = true
    this.busy = steps.length > 0
    this.queue = to === undefined ? [...steps] : [walk(to, speed), ...steps]
    this.next()
  }

  private next() {
    let step = this.queue.shift()
    if (!step) {
      this.busy = false
      this.queue = this.restingRound()
      step = this.queue.shift() as Step
    }
    this.run(step)
  }

  private restingRound(): Step[] {
    if (this.resting === 'work') return [work(8, true)]
    if (this.resting === 'search') return [searching]
    return idleRound(this.home, this.calm)
  }

  private run(step: Step) {
    this.stop()
    const script = this.calm ? quiet(step(this.x)) : step(this.x)
    this.script = script
    this.started = performance.now()
    if (isStill(script)) {
      this.apply(poseAt(script, 0))
      this.timer = window.setTimeout(() => this.next(), script.seconds * 1000)
    } else {
      this.frame = requestAnimationFrame(this.tick)
    }
  }

  private stop() {
    cancelAnimationFrame(this.frame)
    clearTimeout(this.timer)
  }

  private readonly tick = (now: number) => {
    const script = this.script
    if (!script) return
    const time = (now - this.started) / 1000
    this.apply(poseAt(script, time))
    if (!script.loop && time >= script.seconds) this.next()
    else this.frame = requestAnimationFrame(this.tick)
  }

  private apply(pose: Pose) {
    this.pose = pose
    this.x = pose.x
    if (pose.heading) this.heading = pose.heading
    this.root.style.setProperty('--x', pose.x.toFixed(4))
    this.root.style.setProperty('--lift', pose.lift.toFixed(3))
    this.root.classList.toggle('is-working', pose.sparks)
    const transform = `translate(calc(var(--cell) * ${pose.shake}), calc(var(--cell) * ${(-pose.lift).toFixed(3)})) rotate(${pose.tilt * this.heading}deg) scale(${(pose.sx * this.heading).toFixed(3)}, ${pose.sy.toFixed(3)})`
    if (transform !== this.drawn.transform) this.body.style.transform = this.drawn.transform = transform
    const look = `${this.faceOf(pose.face)}:${pose.legs}`
    if (look !== this.drawn.look) {
      this.drawn.look = look
      const [face, legs] = look.split(':') as [Face, Pose['legs']]
      this.sprite.innerHTML = bodyMarkup(face, legs)
    }
    const flag = pose.flag < 0 ? '' : String(pose.flag)
    if (flag !== this.drawn.flag) {
      this.drawn.flag = flag
      this.flag.innerHTML = flag ? flagMarkup(flag as `${number}`) : ''
    }
    const search = pose.search ?? ''
    if (search !== this.drawn.search) {
      this.drawn.search = search
      if (search) this.root.dataset.search = search
      else delete this.root.dataset.search
    }
    const emote = pose.emote ?? ''
    if (emote !== this.drawn.emote) {
      this.drawn.emote = emote
      this.emote.dataset.kind = emote
      this.emote.innerHTML = pose.emote ? emoteMarkup(pose.emote) : ''
    }
  }

  private faceOf(face: Face): Face {
    if (face !== 'neutral' || !this.gaze) return face
    return this.gaze * this.heading > 0 ? 'lookRight' : 'lookLeft'
  }

  private readonly onPointer = (event: PointerEvent) => {
    this.onActivity()
    const box = this.body.getBoundingClientRect()
    const away = event.clientX - (box.left + box.width / 2)
    const gaze = Math.abs(away) < box.width * 0.75 ? 0 : away > 0 ? 1 : -1
    if (gaze === this.gaze) return
    this.gaze = gaze
    if (this.pose) this.apply(this.pose)
  }

  private readonly onActivity = () => {
    this.active = performance.now()
    if (!this.asleep) return
    this.asleep = false
    this.play([startle])
  }

  private readonly checkDrowsy = () => {
    if (this.asleep || this.busy || this.resting !== 'idle' || document.hidden) return
    if (performance.now() - this.active < DROWSY_MS) return
    this.asleep = true
    this.play([sleep])
  }

  private readonly onPoke = () => {
    this.active = performance.now()
    if (this.script?.flags.length) return
    if (this.asleep) {
      this.asleep = false
      return this.play([startle])
    }
    const now = performance.now()
    this.pokes = [...this.pokes.filter((at) => now - at < POKES_MS), now]
    if (this.pokes.length >= POKES_TO_ANNOY) {
      this.pokes = []
      return this.play([annoyed])
    }
    this.play([this.pokes.length === 1 ? cheer : love])
  }
}
