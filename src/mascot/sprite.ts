export type Face = 'neutral' | 'lookLeft' | 'lookRight' | 'happy' | 'proud' | 'love' | 'sad' | 'sleep' | 'blink' | 'focus'
export type Legs = 'stand' | 'stepLeft' | 'stepRight' | 'tucked'
export type Emote = 'heart' | 'drop' | 'sleep' | 'star' | 'alert'

export type Paint = { fill: string; d: string }[]

const COLORS: Record<string, string> = {
  k: '#0e4429',
  e: '#0d1117',
  o: '#26a641',
  h: '#39d353',
  d: '#006d32',
  m: '#033a16',
  p: '#f778ba',
  b: '#58a6ff',
  B: '#a5d6ff',
  r: '#f85149',
  R: '#ffa198',
  z: '#e6edf3',
  y: '#e3b341',
  Y: '#f8e3a1',
  w: '#e6edf3',
  n: '#30363d',
  s: '#8b949e',
  g: '#c9d1d9',
  G: '#bf8700',
  q: '#79c0ff55',
}

export const COLUMNS = 22
export const ROWS = 15

const BODY = [
  '.....kkkkkkkkkkkk.....',
  '....khhhhhhhhhhhhk....',
  '....khoooooooooook....',
  '....khoooooooooook....',
  '....kooooooooooook....',
  '....kooooooooooook....',
  '...dkooooooooooookd...',
  '...dkooooooooooookd...',
  '....kooooooooooook....',
  '....kooooooooooook....',
  '....kddddddddddddk....',
  '.....kkkkkkkkkkkk.....',
]

const LEGS: Record<Legs, string[]> = {
  stand: ['......kdk....kdk......', '......kdk....kdk......', '.....kkkk....kkkk.....'],
  stepLeft: ['......kdk....kdk......', '......kkk....kdk......', '.............kkkk.....'],
  stepRight: ['......kdk....kdk......', '......kdk....kkk......', '.....kkkk.............'],
  tucked: ['......kdk....kdk......', '......kkk....kkk......'],
}

type Mark = readonly [row: number, column: number, cell: string]

const eyes = (shift: number): Mark[] =>
  [5, 6, 7].flatMap((row) => [[row, 7 + shift, 'e'] as const, [row, 14 + shift, 'e'] as const])

const ARCS: Mark[] = [
  [6, 6, 'e'],
  [5, 7, 'e'],
  [6, 8, 'e'],
  [6, 13, 'e'],
  [5, 14, 'e'],
  [6, 15, 'e'],
]

const SHUT: Mark[] = [6, 7, 8, 13, 14, 15].map((column) => [6, column, 'e'] as const)

const FACES: Record<Face, Mark[]> = {
  neutral: eyes(0),
  lookLeft: eyes(-1),
  lookRight: eyes(1),
  happy: [...ARCS, [7, 10, 'e'], [7, 11, 'e'], [8, 10, 'm'], [8, 11, 'm']],
  proud: ARCS,
  love: [
    [5, 6, 'e'],
    [6, 7, 'e'],
    [7, 6, 'e'],
    [5, 15, 'e'],
    [6, 14, 'e'],
    [7, 15, 'e'],
    [7, 4, 'p'],
    [7, 5, 'p'],
    [7, 16, 'p'],
    [7, 17, 'p'],
  ],
  sad: [
    [6, 6, 'e'],
    [7, 7, 'e'],
    [6, 8, 'e'],
    [6, 13, 'e'],
    [7, 14, 'e'],
    [6, 15, 'e'],
    [8, 15, 'b'],
    [9, 15, 'b'],
  ],
  sleep: [...SHUT, [8, 10, 'm'], [8, 11, 'm']],
  blink: SHUT,
  focus: [
    [3, 7, 'e'],
    [4, 7, 'e'],
    [3, 14, 'e'],
    [4, 14, 'e'],
  ],
}

const EMOTES: Record<Emote, string[]> = {
  heart: ['.kk.kk.', 'krRkrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'],
  drop: ['..k..', '.kbk.', 'kbBbk', 'kbbbk', '.kkk.'],
  sleep: ['....zzzz', '......z.', 'zzz..z..', '..z.zzzz', '.z......', 'zzz.....'],
  star: ['...k...', '..kyk..', '.kyYyk.', 'kyYYYyk', '.kyYyk.', '..kyk..', '...k...'],
  alert: ['kkk', 'kzk', 'kzk', 'kzk', 'kkk', 'kzk', 'kkk'],
}

const PROPS = {
  lens: [
    '...ggggg...',
    '..gqqqqqg..',
    '.gqBBqqqqg.',
    '.gqBqqqqqg.',
    '.gqqqqqqqg.',
    '.gqqqqqqqg.',
    '.gqqqqqqqg.',
    '..gqqqqqg..',
    '...gggggG..',
    '........GG.',
    '.........GG',
  ],
  computerA: [
    '..ssssssssssss..',
    '..seeeeeeeeees..',
    '..shhhheeeeees..',
    '..seebbbbeeees..',
    '..seeoooooeees..',
    '..syyeeeeeeees..',
    '..seeeeeeeeees..',
    'ssssssssssssssss',
    '.nnnnnnnnnnnnnn.',
  ],
  computerB: [
    '..ssssssssssss..',
    '..seeeeeeeeees..',
    '..shhhhhhheees..',
    '..seebbbeeeees..',
    '..seeooooeeees..',
    '..syyyyyeeeees..',
    '..seeeeeeeeees..',
    'ssssssssssssssss',
    '.nnnnnnnnnnnnnn.',
  ],
} as const

export type Prop = keyof typeof PROPS

export const FLAG = { columns: 8, rows: 12, frames: 4, left: 19, top: -4 } as const

export const EMOTE = { left: 15, gap: 1 } as const

const flagGrid = (frame: number): string[] => {
  const grid = Array.from({ length: FLAG.rows }, () => Array.from({ length: FLAG.columns }, () => '.'))
  grid.forEach((row) => (row[0] = 's'))
  for (let x = 0; x < FLAG.columns - 1; x++) {
    const ripple = Math.round(Math.sin(x * 0.9 - (frame * Math.PI) / 2) * Math.min(1, x / 2))
    for (let y = 0; y < 4; y++) {
      const row = grid[1 + ripple + y]
      if (row) row[x + 1] = (x + y) % 2 ? 'n' : 'w'
    }
  }
  return grid.map((row) => row.join(''))
}

const bodyGrid = (face: Face, legs: Legs): string[] => {
  const body = BODY.map((row) => row.split(''))
  for (const [row, column, cell] of FACES[face]) {
    const line = body[row]
    if (line) line[column] = cell
  }
  const rows = body.map((row) => row.join(''))
  return legs === 'tucked' ? ['.'.repeat(COLUMNS), ...rows, ...LEGS.tucked] : [...rows, ...LEGS[legs]]
}

const paintOf = (grid: readonly string[]): Paint => {
  const paths = new Map<string, string>()
  grid.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const cell = row[x] as string
      let end = x + 1
      while (row[end] === cell) end++
      if (COLORS[cell]) paths.set(cell, `${paths.get(cell) ?? ''}M${x} ${y}h${end - x}v1h${x - end}z`)
      x = end
    }
  })
  return [...paths].map(([cell, d]) => ({ fill: COLORS[cell] as string, d }))
}

const markup = (paint: Paint) => paint.map(({ fill, d }) => `<path fill="${fill}" d="${d}"/>`).join('')

const cached = <K extends string>(draw: (key: K) => string) => {
  const memory = new Map<K, string>()
  return (key: K) => {
    let value = memory.get(key)
    if (value === undefined) memory.set(key, (value = draw(key)))
    return value
  }
}

export const bodyPaint = (face: Face, legs: Legs): Paint => paintOf(bodyGrid(face, legs))

const bodyByKey = cached((key: `${Face}:${Legs}`) => {
  const [face, legs] = key.split(':') as [Face, Legs]
  return markup(bodyPaint(face, legs))
})

export const bodyMarkup = (face: Face, legs: Legs) => bodyByKey(`${face}:${legs}`)

export const flagPaint = (frame: number): Paint => paintOf(flagGrid(frame))

export const flagMarkup = cached((frame: `${number}`) => markup(flagPaint(Number(frame))))

export const emotePaint = (emote: Emote) => {
  const rows = EMOTES[emote]
  return { paint: paintOf(rows), columns: Math.max(...rows.map((row) => row.length)), rows: rows.length }
}

export const emoteMarkup = cached((emote: Emote) => {
  const { paint, columns, rows } = emotePaint(emote)
  return `<svg viewBox="0 0 ${columns} ${rows}" shape-rendering="crispEdges" style="width:calc(var(--cell) * ${columns});height:calc(var(--cell) * ${rows})">${markup(paint)}</svg>`
})

export const propPaint = (prop: Prop) => {
  const rows = PROPS[prop]
  return { paint: paintOf(rows), columns: Math.max(...rows.map((row) => row.length)), rows: rows.length }
}
