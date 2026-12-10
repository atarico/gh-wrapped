import { Resvg } from '@resvg/resvg-js'
import satori from 'satori'
import { readStory } from '../server/stories.js'
import { LOGIN } from '../src/project.js'
import { en } from '../src/story/copy/en.js'
import type { Wrapped } from '../src/wrapped/types.js'

type Style = Record<string, string | number>
type Node = { type: string; props: { style?: Style; src?: string; width?: number; height?: number; children?: (Node | string)[] | string } }

const WIDTH = 1200
const HEIGHT = 630
const PAPER = '#e6edf3'
const MUTED = '#8b949e'
const CANVAS = '#0d1117'
const BORDER = '#30363d'
const LEVELS = [1, 3, 4, 0, 2, 3, 1, 0, 2]
const SHADES = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353']
const MARK_CELL = 8
const MARK_GAP = 3
const MARK_SIZE = MARK_CELL * 3 + MARK_GAP * 2
const MARK_PIXELS = 36
const GRID = { pitch: 40, cell: 30, radius: 6 }
const QUARTILES = [0.25, 0.5, 0.75]
const FADE = { center: 0.14, edge: 0.85 }
const LATIN = /^[\x20-\x7e -ɏ]+$/

const mark = (): string => {
  const cells = LEVELS.map(
    (level, index) =>
      `<rect x="${(index % 3) * (MARK_CELL + MARK_GAP)}" y="${Math.floor(index / 3) * (MARK_CELL + MARK_GAP)}" width="${MARK_CELL}" height="${MARK_CELL}" rx="2" fill="${SHADES[level]}"/>`,
  ).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MARK_SIZE} ${MARK_SIZE}">${cells}</svg>`
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

const levelsOf = (days: readonly number[]) => {
  const active = days.filter((count) => count > 0).sort((a, b) => a - b)
  const limits = QUARTILES.map((share) => active[Math.floor(share * (active.length - 1))] ?? 0)
  return (count: number) => (count > 0 ? 1 + limits.filter((limit) => count > limit).length : 0)
}

const grid = (days: readonly number[]): string => {
  const level = levelsOf(days)
  const columns = Math.ceil(WIDTH / GRID.pitch)
  const rows = Math.ceil(HEIGHT / GRID.pitch)
  const inset = (GRID.pitch - GRID.cell) / 2
  const cells = Array.from({ length: columns * rows }, (_, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    const x = column * GRID.pitch + inset
    const y = row * GRID.pitch + inset
    const reach = Math.hypot((x - WIDTH / 2) / (WIDTH / 2), (y - HEIGHT / 2) / (HEIGHT / 2)) / Math.SQRT2
    const opacity = (FADE.center + (FADE.edge - FADE.center) * reach ** 2).toFixed(2)
    const shade = SHADES[level(days[(column * rows + row) % Math.max(1, days.length)] ?? 0)]
    return `<rect x="${x}" y="${y}" width="${GRID.cell}" height="${GRID.cell}" rx="${GRID.radius}" fill="${shade}" fill-opacity="${opacity}"/>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">${cells}</svg>`
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

const box = (style: Style, ...children: (Node | string)[]): Node => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } })

const picture = (src: string, size: number, style: Style = {}): Node => ({ type: 'img', props: { src, width: size, height: size, style } })

const asset = async (origin: string, path: string) => (await fetch(new URL(path, origin))).arrayBuffer()

const embedded = async (url: string): Promise<string> => {
  const response = await fetch(url)
  const type = response.headers.get('content-type') ?? 'image/jpeg'
  return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`
}

const nameOf = ({ user }: Wrapped) => {
  const first = user.name.trim().split(/\s+/)[0] ?? ''
  return LATIN.test(first) && first.length <= 14 ? first : `@${user.login}`
}

const fact = (value: string, label: string): Node =>
  box(
    { flexDirection: 'column', gap: 6 },
    box({ fontFamily: 'Hubot Sans', fontSize: 40, color: PAPER, letterSpacing: -1 }, value),
    box({ fontFamily: 'Mona Sans', fontSize: 22, color: MUTED }, label),
  )

const card = (wrapped: Wrapped, backdrop: string, avatar: string, host: string): Node =>
  box(
    { width: WIDTH, height: HEIGHT, backgroundColor: CANVAS, position: 'relative' },
    { type: 'img', props: { src: backdrop, width: WIDTH, height: HEIGHT, style: { position: 'absolute', left: 0, top: 0 } } },
    box(
      { position: 'absolute', left: 0, top: 0, width: WIDTH, height: HEIGHT, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26 },
      box(
        { alignItems: 'center', gap: 18 },
        picture(avatar, 72, { borderRadius: 72, border: `3px solid ${BORDER}` }),
        box({ fontFamily: 'Mona Sans', fontSize: 30, color: MUTED }, `@${wrapped.user.login}`),
      ),
      box(
        { fontFamily: 'Hubot Sans', fontSize: 68, color: PAPER, letterSpacing: -2, textAlign: 'center', maxWidth: 1040, justifyContent: 'center' },
        `${nameOf(wrapped)}'s ${wrapped.year} on GitHub`,
      ),
      box(
        { gap: 72, marginTop: 8 },
        fact(wrapped.totals.contributions.toLocaleString('en-US'), 'contributions'),
        fact(`${wrapped.calendar.longestStreak} days`, 'longest streak'),
        fact(en.archetype.titles[wrapped.archetype.id], 'dev archetype'),
      ),
    ),
    box({ position: 'absolute', left: 56, bottom: 40, alignItems: 'center', gap: 14 }, picture(mark(), MARK_PIXELS), box({ fontFamily: 'Hubot Sans', fontSize: 26, color: PAPER }, 'gh-wrapped'), box({ fontFamily: 'Mona Sans', fontSize: 22, color: MUTED }, host)),
  )

export async function GET(request: Request): Promise<Response> {
  const { origin, host, searchParams } = new URL(request.url)
  const login = searchParams.get('u') ?? ''
  const wrapped = LOGIN.test(login) ? await readStory(login).catch(() => null) : null
  if (!wrapped) return Response.redirect(new URL('/og.jpg', origin), 302)

  const [display, text, avatar] = await Promise.all([
    asset(origin, '/fonts/hubot-sans-800.woff'),
    asset(origin, '/fonts/mona-sans-500.woff'),
    embedded(`${wrapped.user.avatarUrl}&s=144`),
  ])
  const svg = await satori(card(wrapped, grid(wrapped.calendar.days), avatar, host) as never, {
    width: WIDTH,
    height: HEIGHT,
    fonts: [
      { name: 'Hubot Sans', data: display, weight: 800, style: 'normal' },
      { name: 'Mona Sans', data: text, weight: 500, style: 'normal' },
    ],
  })
  const image = new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } }).render().asPng()
  return new Response(new Uint8Array(image), {
    headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
  })
}
