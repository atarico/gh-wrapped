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
const ACCENT = '#b5a6ff'
const PAPER = '#f4f4f5'
const LATIN = /^[\x20-\x7e -ɏ]+$/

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
    box({ fontFamily: 'Unbounded', fontSize: 40, color: PAPER, letterSpacing: -1 }, value),
    box({ fontFamily: 'Geist', fontSize: 22, color: 'rgba(244,244,245,0.62)' }, label),
  )

const card = (wrapped: Wrapped, backdrop: string, avatar: string, host: string): Node =>
  box(
    { width: WIDTH, height: HEIGHT, backgroundColor: '#121212', position: 'relative' },
    { type: 'img', props: { src: backdrop, width: WIDTH, height: HEIGHT, style: { position: 'absolute', left: 0, top: 0 } } },
    box(
      { position: 'absolute', left: 0, top: 0, width: WIDTH, height: HEIGHT, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26 },
      box(
        { alignItems: 'center', gap: 18 },
        picture(avatar, 72, { borderRadius: 72, border: `3px solid ${ACCENT}` }),
        box({ fontFamily: 'Geist', fontSize: 30, color: ACCENT }, `@${wrapped.user.login}`),
      ),
      box(
        { fontFamily: 'Unbounded', fontSize: 68, color: ACCENT, letterSpacing: -2, textAlign: 'center', maxWidth: 1040, justifyContent: 'center' },
        `${nameOf(wrapped)}'s ${wrapped.year} on GitHub`,
      ),
      box(
        { gap: 72, marginTop: 8 },
        fact(wrapped.totals.contributions.toLocaleString('en-US'), 'contributions'),
        fact(`${wrapped.calendar.longestStreak} days`, 'longest streak'),
        fact(en.archetype.titles[wrapped.archetype.id], 'dev archetype'),
      ),
    ),
    box({ position: 'absolute', left: 56, bottom: 40, fontFamily: 'Unbounded', fontSize: 24, color: PAPER }, host),
  )

export async function GET(request: Request): Promise<Response> {
  const { origin, host, searchParams } = new URL(request.url)
  const login = searchParams.get('u') ?? ''
  const wrapped = LOGIN.test(login) ? await readStory(login).catch(() => null) : null
  if (!wrapped) return Response.redirect(new URL('/og.jpg', origin), 302)

  const [display, text, backdrop, avatar] = await Promise.all([
    asset(origin, '/fonts/unbounded-800.woff'),
    asset(origin, '/fonts/geist-500.woff'),
    embedded(`${origin}/og-base.jpg`),
    embedded(`${wrapped.user.avatarUrl}&s=144`),
  ])
  const svg = await satori(card(wrapped, backdrop, avatar, host) as never, {
    width: WIDTH,
    height: HEIGHT,
    fonts: [
      { name: 'Unbounded', data: display, weight: 800, style: 'normal' },
      { name: 'Geist', data: text, weight: 500, style: 'normal' },
    ],
  })
  const image = new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } }).render().asPng()
  return new Response(new Uint8Array(image), {
    headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
  })
}
