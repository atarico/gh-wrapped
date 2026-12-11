import { FLAG, type Emote, type Face, type Legs } from './sprite'

type Span = readonly [from: number, to: number]

export type Script = {
  seconds: number
  path: (readonly [number, number])[]
  hops: (readonly [number, number])[]
  faces: (readonly [number, Face])[]
  walking: Span[]
  rate: number
  shakes: Span[]
  emotes: { kind: Emote; from: number; to: number }[]
  works: Span[]
  flags: Span[]
  breathes: Span[]
  search: 'off' | 'loop' | 'still'
  waving: boolean
  loop: boolean
}

export type Step = (x: number) => Script

export type Pose = {
  x: number
  lift: number
  sx: number
  sy: number
  tilt: number
  shake: number
  face: Face
  legs: Legs
  heading: -1 | 0 | 1
  emote: Emote | null
  flag: number
  sparks: boolean
  search: 'peer' | 'type' | null
}

export const HOP = 0.42
const STEP_FPS = 8
const SPRINT_FPS = 14
export const WALK = 0.24
const SPRINT = 0.55
const BEAT = 0.56
const BREATH = 2.4
const SEARCH_BEAT = 1.8
const TYPE_FPS = 9
const TYPE_BOUNCE = 0.7
const PEER_LIFT = 0.5
const STRIDE: Legs[] = ['stand', 'stepLeft', 'stand', 'stepRight']

const blank = (seconds: number, x: number, extra: Partial<Script> = {}): Script => ({
  seconds,
  path: [[0, x]],
  hops: [],
  faces: [[0, 'neutral']],
  walking: [],
  rate: STEP_FPS,
  shakes: [],
  emotes: [],
  works: [],
  flags: [],
  breathes: [],
  search: 'off',
  waving: true,
  loop: false,
  ...extra,
})

const within = (t: number, [from, to]: Span) => t >= from && t < to

const hopsEvery = (start: number, heights: number[]) =>
  heights.map((height, index) => [start + index * (HOP + 0.06), height] as const)

export const chain =
  (...steps: Step[]): Step =>
  (x) => {
    const out = blank(0, x, { path: [], faces: [] })
    let offset = 0
    let at = x
    for (const step of steps) {
      const script = step(at)
      const span = ([from, to]: Span): Span => [from + offset, to + offset]
      out.path.push(...script.path.map(([t, value]) => [t + offset, value] as const))
      out.hops.push(...script.hops.map(([t, height]) => [t + offset, height] as const))
      out.faces.push(...script.faces.map(([t, face]) => [t + offset, face] as const))
      out.walking.push(...script.walking.map(span))
      out.shakes.push(...script.shakes.map(span))
      out.works.push(...script.works.map(span))
      out.flags.push(...script.flags.map(span))
      out.breathes.push(...script.breathes.map(span))
      out.emotes.push(...script.emotes.map((emote) => ({ ...emote, from: emote.from + offset, to: emote.to + offset })))
      out.rate = Math.max(out.rate, script.rate)
      offset += script.seconds
      at = endOf(script)
    }
    out.seconds = offset
    return out
  }

export const endOf = (script: Script) => script.path[script.path.length - 1]?.[1] ?? 0

export const rest =
  (seconds: number, face: Face = 'neutral'): Step =>
  (x) =>
    blank(seconds, x, { faces: [[0, face]] })

export const blink: Step = (x) =>
  blank(0.55, x, {
    faces: [
      [0, 'neutral'],
      [0.18, 'blink'],
      [0.34, 'neutral'],
    ],
  })

export const smile: Step = (x) =>
  blank(1.5, x, {
    faces: [
      [0, 'happy'],
      [1.3, 'neutral'],
    ],
  })

export const look: Step = (x) =>
  blank(2.6, x, {
    faces: [
      [0, 'lookLeft'],
      [0.9, 'neutral'],
      [1.25, 'lookRight'],
      [2.15, 'neutral'],
    ],
  })

export const hop =
  (times = 1, height = 4): Step =>
  (x) =>
    blank(0.2 + times * (HOP + 0.06), x, {
      hops: hopsEvery(0.12, Array.from({ length: times }, () => height)),
      faces: [
        [0, 'happy'],
        [0.12 + times * (HOP + 0.06), 'neutral'],
      ],
    })

export const walk =
  (to: number, speed = WALK, face: Face = 'neutral'): Step =>
  (x) => {
    const seconds = Math.max(0.25, Math.abs(to - x) / speed)
    return blank(seconds, x, {
      path: [
        [0, x],
        [seconds, to],
      ],
      walking: [[0, seconds]],
      faces: [[0, face]],
      rate: speed > WALK * 1.5 ? SPRINT_FPS : STEP_FPS,
    })
  }

export const cheer: Step = (x) =>
  blank(2.4, x, {
    hops: hopsEvery(0.1, [5, 4]),
    faces: [
      [0, 'happy'],
      [1.05, 'love'],
      [2.25, 'neutral'],
    ],
    emotes: [{ kind: 'heart', from: 1.0, to: 2.25 }],
  })

export const love: Step = (x) =>
  blank(2.6, x, {
    hops: [[0.15, 3]],
    faces: [
      [0, 'love'],
      [2.45, 'neutral'],
    ],
    emotes: [{ kind: 'heart', from: 0.3, to: 2.45 }],
  })

export const starry: Step = (x) =>
  blank(2.5, x, {
    hops: [[0.1, 6]],
    faces: [
      [0, 'happy'],
      [0.6, 'proud'],
      [2.3, 'neutral'],
    ],
    emotes: [{ kind: 'star', from: 0.4, to: 2.3 }],
  })

export const excited: Step = (x) =>
  blank(2.9, x, {
    shakes: [[0.05, 0.85]],
    hops: hopsEvery(0.95, [4, 5, 6]),
    faces: [
      [0, 'focus'],
      [0.9, 'happy'],
      [2.7, 'neutral'],
    ],
    emotes: [{ kind: 'alert', from: 0.05, to: 0.85 }],
  })

export const doze: Step = (x) =>
  blank(3.8, x, {
    faces: [
      [0, 'blink'],
      [0.45, 'sleep'],
      [2.95, 'focus'],
      [3.5, 'neutral'],
    ],
    breathes: [[0.45, 2.95]],
    emotes: [
      { kind: 'sleep', from: 0.6, to: 2.9 },
      { kind: 'alert', from: 2.95, to: 3.6 },
    ],
    hops: [[3.0, 4]],
  })

export const sleep: Step = (x) =>
  blank(BREATH * 2, x, {
    faces: [[0, 'sleep']],
    breathes: [[0, BREATH * 2]],
    emotes: [{ kind: 'sleep', from: 0, to: BREATH * 2 }],
    loop: true,
  })

export const startle: Step = (x) =>
  blank(1.2, x, {
    hops: [[0.08, 5]],
    faces: [
      [0, 'focus'],
      [0.75, 'neutral'],
    ],
    emotes: [{ kind: 'alert', from: 0, to: 0.9 }],
  })

export const annoyed: Step = (x) =>
  blank(2.2, x, {
    shakes: [[0.1, 1.3]],
    faces: [
      [0, 'sad'],
      [2.0, 'neutral'],
    ],
    emotes: [{ kind: 'drop', from: 0.2, to: 2.0 }],
  })

export const sad: Step = (x) =>
  blank(3.0, x, {
    hops: [[0.2, 2]],
    faces: [
      [0, 'neutral'],
      [0.6, 'sad'],
      [2.75, 'neutral'],
    ],
    emotes: [{ kind: 'drop', from: 0.7, to: 2.6 }],
  })

export const work =
  (beats: number, loop = false): Step =>
  (x) =>
    blank(beats * BEAT, x, { faces: [[0, 'focus']], works: [[0, beats * BEAT]], loop })

export const searching: Step = (x) =>
  blank(SEARCH_BEAT * 2, x, { faces: [[0, 'focus']], search: 'loop', loop: true })

export const done: Step = (x) =>
  blank(2.6, x, {
    hops: [[0.04, 2]],
    faces: [
      [0, 'proud'],
      [2.45, 'neutral'],
    ],
    flags: [[0, 2.45]],
    walking: [[0.5, 2.2]],
    rate: 5,
  })

export const finish = (beats = 4): Step => chain(work(beats), done)

const choose = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)] as T

const elsewhere = (from: number) => {
  const spot = 0.06 + Math.random() * 0.88
  return Math.abs(spot - from) >= 0.33 ? spot : spot < 0.5 ? spot + 0.33 : spot - 0.33
}

export const idleRound = (home: number, calm: boolean): Step[] => {
  const flavors: Step[] = [hop(1), smile, look, chain(work(3), rest(0.6, 'proud'))]
  const [first, second] = [choose(flavors), choose(flavors)]
  if (calm) return [rest(3.5), blink, rest(4), smile, rest(4.5), look, rest(5), blink]
  return [
    rest(3.5),
    walk(elsewhere(home)),
    rest(2),
    blink,
    rest(3),
    first as Step,
    rest(3),
    walk(home),
    rest(3.5),
    blink,
    rest(4.5),
    second as Step,
  ]
}

export const sprint = (to: number): Step => chain(walk(to, SPRINT, 'happy'), hop(2, 5))

export const calm = (script: Script): Script => ({
  ...script,
  path: [[0, endOf(script)]],
  hops: [],
  walking: [],
  shakes: [],
  works: [],
  breathes: [],
  search: script.search === 'loop' ? 'still' : script.search,
  waving: false,
})

export const isStill = (script: Script) =>
  new Set(script.path.map(([, x]) => x)).size <= 1 &&
  script.faces.length <= 1 &&
  !script.hops.length &&
  !script.walking.length &&
  !script.shakes.length &&
  !script.works.length &&
  !script.flags.length &&
  !script.breathes.length &&
  script.search !== 'loop' &&
  !script.emotes.length

const positionAt = (path: Script['path'], t: number) => {
  const after = path.findIndex(([time]) => time > t)
  if (after === -1) return path[path.length - 1]?.[1] ?? 0
  if (after === 0) return path[0]?.[1] ?? 0
  const [t0, x0] = path[after - 1] as readonly [number, number]
  const [t1, x1] = path[after] as readonly [number, number]
  return x0 + ((x1 - x0) * (t - t0)) / (t1 - t0)
}

export const poseAt = (script: Script, time: number): Pose => {
  const t = script.loop ? time % script.seconds : Math.min(time, script.seconds)
  const x = positionAt(script.path, t)
  const ahead = positionAt(script.path, Math.min(script.seconds, t + 0.05))
  let lift = 0
  let squash = 0
  let stretch = 0
  for (const [start, height] of script.hops) {
    const p = (t - start) / HOP
    if (p >= 0 && p <= 1) {
      lift += Math.sin(Math.PI * p) * height
      stretch += Math.sin(Math.PI * p) * 0.07
    }
    if (t >= start - 0.1 && t < start) squash = Math.max(squash, 1 - (start - t) / 0.1)
    if (t >= start + HOP && t < start + HOP + 0.14) squash = Math.max(squash, 1 - (t - start - HOP) / 0.14)
  }
  let sx = 1 + squash * 0.1 - stretch * 0.5
  let sy = 1 - squash * 0.16 + stretch
  let tilt = 0
  let legs: Legs = script.walking.some((span) => within(t, span)) ? (STRIDE[Math.floor(t * script.rate) % STRIDE.length] ?? 'stand') : 'stand'
  const working = script.works.find((span) => within(t, span))
  if (working) {
    const phase = ((t - working[0]) % BEAT) / BEAT
    if (phase < 0.5) {
      tilt = -7
      sy *= 1.05
      lift += 0.6
    } else {
      sx *= 1.08
      sy *= 0.86
      legs = 'tucked'
    }
  }
  let search: Pose['search'] = null
  if (script.search !== 'off') {
    search = script.search === 'loop' && t >= SEARCH_BEAT ? 'type' : 'peer'
    if (search === 'peer') lift += PEER_LIFT
    else if (Math.floor(t * TYPE_FPS) % 2) lift += TYPE_BOUNCE
  }
  const breathing = script.breathes.find((span) => within(t, span))
  if (breathing) sy *= 1 - 0.035 * (0.5 - 0.5 * Math.cos((2 * Math.PI * (t - breathing[0])) / BREATH))
  const shaking = script.shakes.some((span) => within(t, span))
  const holding = script.flags.find((span) => within(t, span))
  const scripted = script.faces.reduce<Face>((current, [from, next]) => (from <= t ? next : current), script.faces[0]?.[1] ?? 'neutral')
  const face = search === 'type' ? 'neutral' : scripted
  return {
    x,
    lift,
    sx,
    sy,
    tilt,
    shake: shaking ? (Math.floor(t * 22) % 2 ? 0.4 : -0.4) : 0,
    face,
    legs,
    heading: ahead > x + 1e-4 ? 1 : ahead < x - 1e-4 ? -1 : 0,
    emote: script.emotes.find((emote) => t >= emote.from && t < emote.to)?.kind ?? null,
    flag: holding ? (script.waving ? Math.floor((t - holding[0]) * 7) % FLAG.frames : 0) : -1,
    sparks: Boolean(working),
    search,
  }
}
