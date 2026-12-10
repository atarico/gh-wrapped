import type { Block, Slide } from '../story/slides'
import type { ArchetypeId } from '../wrapped/types'
import { CARD, FONT, type FontRole } from './theme'

export type Tone = 'accent' | 'soft' | 'bright' | 'muted'

export type TextOp = {
  kind: 'text'
  text: string
  x: number
  y: number
  size: number
  weight: number
  role: FontRole
  tone: Tone
  align: CanvasTextAlign
  tracking: number
  order: number
  chip?: boolean
}

export type VisualOp = {
  kind: 'visual'
  visual:
    | { kind: 'clock'; hours: number[]; peak: number; dial: string[] }
    | { kind: 'year'; year: number; days: number[]; months: string[] }
    | { kind: 'months'; totals: number[]; peak: number; months: string[] }
    | { kind: 'avatar'; url: string }
    | { kind: 'logo'; url: string }
    | { kind: 'badges'; items: { url: string; tier: number }[] }
    | { kind: 'emblem'; archetype: ArchetypeId }
  x: number
  y: number
  width: number
  height: number
  order: number
}

export type RuleOp = { kind: 'rule'; x: number; y: number; width: number; order: number }

export type PanelOp = { kind: 'panel'; x: number; y: number; width: number; height: number; order: number }

export type Op = TextOp | RuleOp | PanelOp | VisualOp

type Style = { size: number; weight: number; role: FontRole; tone: Tone; leading: number; tracking: number }

type Piece = { height: number; gap: number; place: (top: number, order: number) => Op[] }

const WIDTH = CARD.width - CARD.side * 2
const CENTER = CARD.width / 2
const LEFT = CARD.side
const PANEL_PAD = 40

const EYEBROW: Style = { size: 30, weight: 500, role: 'mono', tone: 'accent', leading: 1.9, tracking: 0 }
const CAPTION: Style = { size: 38, weight: 400, role: 'text', tone: 'soft', leading: 1.45, tracking: 0 }
const MESSAGE: Style = { size: 50, weight: 500, role: 'mono', tone: 'bright', leading: 1.3, tracking: -0.5 }
const META: Style = { size: 28, weight: 400, role: 'mono', tone: 'muted', leading: 1.3, tracking: 0 }
const RANK: Style = { size: 34, weight: 500, role: 'mono', tone: 'muted', leading: 1, tracking: 0 }
const SHARE: Style = { size: 34, weight: 500, role: 'mono', tone: 'soft', leading: 1, tracking: 0 }
const ROWS = { lead: 136, rest: 96, leadSize: 76, restSize: 50, name: 84, pictured: 112, logo: 0.62, value: 150, cascade: 0.5 }
const TITLE_SIZES = [104, 92, 80, 68]
const TITLE_LINES = 3
const MESSAGE_LINES = 4

let measurer: CanvasRenderingContext2D | null = null

const context = () => (measurer ??= document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D)

export const fontOf = (style: Pick<Style, 'size' | 'weight' | 'role'>) => `${style.weight} ${style.size}px ${FONT[style.role]}`

const widthOf = (text: string, style: Style) => {
  const ctx = context()
  ctx.font = fontOf(style)
  ctx.letterSpacing = `${style.tracking}px`
  return ctx.measureText(text).width
}

const UNSPACED = /[　-ヿ㐀-鿿＀-￯]/
const CLOSING = /^[、。，．！？：；）」』】〉》…ー%]/
const KANA_EDGE = /[゠-ヿ]$/
const KANA_START = /^[゠-ヿ]/
const LATIN_EDGE = /[!-~]$/
const LATIN_START = /^[!-~]/
const words = new Intl.Segmenter(undefined, { granularity: 'word' })

const joined = (before: string, after: string) =>
  (LATIN_EDGE.test(before) && LATIN_START.test(after)) || (KANA_EDGE.test(before) && KANA_START.test(after))

const segments = (text: string): string[] =>
  [...words.segment(text)].reduce<string[]>((parts, { segment }) => {
    const last = parts[parts.length - 1]
    if (last !== undefined && joined(last, segment)) parts[parts.length - 1] = last + segment
    else parts.push(segment)
    return parts
  }, [])

const tokens = (text: string): string[] => (UNSPACED.test(text) ? segments(text) : text.split(/[ \n]+/).map((word) => `${word} `))

const greedy = (parts: string[], style: Style, width: number): string[] => {
  const lines: string[] = []
  let line = ''
  for (const token of parts) {
    const next = line + token
    if (line.trim() && !CLOSING.test(token) && widthOf(next.trimEnd(), style) > width) {
      lines.push(line.trim())
      line = token.trimStart()
    } else {
      line = next
    }
  }
  return line.trim() ? [...lines, line.trim()] : lines
}

const balanced = (parts: string[], style: Style, width: number): string[] => {
  const lines = greedy(parts, style, width)
  let low = width / lines.length
  let high = width
  while (high - low > 8) {
    const middle = (low + high) / 2
    if (greedy(parts, style, middle).length > lines.length) low = middle
    else high = middle
  }
  return greedy(parts, style, high)
}

const wrap = (text: string, style: Style, width: number): string[] =>
  UNSPACED.test(text) ? balanced(tokens(text), style, width) : greedy(tokens(text), style, width)

const clamp = (lines: string[], limit: number): string[] =>
  lines.length <= limit ? lines : [...lines.slice(0, limit - 1), `${lines[limit - 1]}…`]

const lineHeight = (style: Style) => style.size * style.leading

const textLines = (lines: string[], style: Style, x: number, align: CanvasTextAlign, chip = false) => ({
  height: lines.length * lineHeight(style),
  place: (top: number, order: number): TextOp[] =>
    lines.map((text, index) => ({
      kind: 'text',
      text,
      x,
      y: top + (index + 0.5) * lineHeight(style),
      size: style.size,
      weight: style.weight,
      role: style.role,
      tone: style.tone,
      align,
      tracking: style.tracking,
      order,
      ...(chip ? { chip } : {}),
    })),
})

const titleStyle = (text: string): { style: Style; lines: string[] } => {
  for (const size of TITLE_SIZES) {
    const style: Style = { size, weight: 800, role: 'display', tone: 'bright', leading: 1.12, tracking: -size * 0.02 }
    const lines = wrap(text, style, WIDTH)
    const fits = lines.every((line) => widthOf(line, style) <= WIDTH)
    if ((lines.length <= TITLE_LINES && fits) || size === TITLE_SIZES.at(-1)) return { style, lines }
  }
  throw new Error('unreachable')
}

const PIECES: { [K in Block['kind']]: (block: Extract<Block, { kind: K }>) => Piece } = {
  eyebrow: (block) => ({ gap: 28, ...textLines(wrap(block.text, EYEBROW, WIDTH - 80), EYEBROW, LEFT, 'left', true) }),
  title: (block) => {
    const { style, lines } = titleStyle(block.text)
    return { gap: 48, ...textLines(lines, style, LEFT, 'left') }
  },
  caption: (block) => ({ gap: 0, ...textLines(wrap(block.text, CAPTION, WIDTH - 40), CAPTION, LEFT, 'left') }),
  commit: (block) => {
    const inner = WIDTH - PANEL_PAD * 2
    const x = LEFT + PANEL_PAD
    const head = textLines(['git commit -m'], META, x, 'left')
    const body = textLines(clamp(wrap(`“${block.message}”`, MESSAGE, inner), MESSAGE_LINES), MESSAGE, x, 'left')
    const foot = textLines(clamp(wrap(`${block.sha} · ${block.repo}`, META, inner), 1), META, x, 'left')
    const bodyTop = PANEL_PAD + head.height + 20
    const footTop = bodyTop + body.height + 24
    const height = footTop + foot.height + PANEL_PAD
    return {
      gap: 48,
      height,
      place: (top, order) => [
        { kind: 'panel' as const, x: LEFT, y: top, width: WIDTH, height, order },
        ...head.place(top + PANEL_PAD, order),
        ...body.place(top + bodyTop, order),
        ...foot.place(top + footTop, order),
      ],
    }
  },
  ranking: (block) => {
    const pictured = block.rows.some((row) => row.image)
    const column = pictured ? ROWS.pictured : ROWS.name
    const room = WIDTH - column - (block.rows.some((row) => row.value) ? ROWS.value : 0)
    const tops = block.rows.map((_, index) => (index === 0 ? 0 : ROWS.lead + (index - 1) * ROWS.rest))
    return {
      gap: 52,
      height: ROWS.lead + (block.rows.length - 1) * ROWS.rest,
      place: (top, order) =>
        block.rows.flatMap((row, index): Op[] => {
          const lead = index === 0
          const height = lead ? ROWS.lead : ROWS.rest
          const base = lead ? ROWS.leadSize : ROWS.restSize
          const natural: Style = { size: base, weight: 800, role: 'display', tone: lead ? 'bright' : 'accent', leading: 1, tracking: -base * 0.02 }
          const size = Math.floor(base * Math.min(1, room / widthOf(row.name, natural)))
          const name: Style = { ...natural, size, tracking: -size * 0.02 }
          const y = top + (tops[index] ?? 0)
          const step = order + index * ROWS.cascade
          const line = (text: string, style: Style, x: number, align: CanvasTextAlign) =>
            textLines([text], { ...style, leading: height / style.size }, x, align).place(y, step)
          return [
            ...(row.image
              ? [mark(row.image, y + (height * (1 - ROWS.logo)) / 2, height * ROWS.logo, step)]
              : line(String(index + 1), RANK, CARD.side, 'left')),
            ...line(row.name, name, CARD.side + column, 'left'),
            ...(row.value ? line(row.value, SHARE, CARD.width - CARD.side, 'right') : []),
            ...(index < block.rows.length - 1 ? [{ kind: 'rule' as const, x: CARD.side, y: y + height, width: WIDTH, order: step }] : []),
          ]
        }),
    }
  },
  clock: (block) => visual(block, 580, 580),
  year: (block) => visual(block, 868, 580),
  logo: (block) => visual({ kind: 'logo', url: block.url }, 200, 200, true),
  badges: (block) => visual({ kind: 'badges', items: block.items }, 780, Math.ceil(block.items.length / 3) * 250),
  avatar: (block) => visual({ kind: 'avatar', url: block.url }, 240, 240, true),
  months: (block) => visual(block, 868, 460),
  emblem: (block) => visual({ kind: 'emblem', archetype: block.archetype }, 520, 520),
}

const mark = (url: string, y: number, size: number, order: number): VisualOp => ({
  kind: 'visual',
  visual: { kind: 'logo', url },
  x: CARD.side,
  y,
  width: size,
  height: size,
  order,
})

function visual(content: VisualOp['visual'], width: number, height: number, aligned = false): Piece {
  return {
    gap: 48,
    height,
    place: (top, order) => [{ kind: 'visual', visual: content, x: aligned ? LEFT : CENTER - width / 2, y: top, width, height, order }],
  }
}

const piece = <K extends Block['kind']>(block: Extract<Block, { kind: K }>): Piece => PIECES[block.kind as K](block)

const bottomOfOp = (op: Op) => (op.kind === 'text' ? op.y + op.size / 2 : op.kind === 'visual' || op.kind === 'panel' ? op.y + op.height : op.y + 1)

export const bottomOf = (ops: Op[]) => Math.max(CARD.top, ...ops.map(bottomOfOp))

export const layoutSlide = (slide: Slide): Op[] => {
  const pieces = slide.blocks.map((block) => piece(block))
  const total = pieces.reduce((sum, item, index) => sum + item.height + (index < pieces.length - 1 ? item.gap : 0), 0)
  let top = (CARD.top + CARD.bottom) / 2 - total / 2
  return pieces.flatMap((item, order) => {
    const ops = item.place(top, order)
    top += item.height + item.gap
    return ops
  })
}
