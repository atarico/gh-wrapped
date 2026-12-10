import { readStory } from '../server/stories.js'
import { LOGIN, storyUrl } from '../src/project.js'

const PREVIEW_VERSION = 3

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

const escaped = (text: string) => text.replace(/[&<>"]/g, (character) => ENTITIES[character] ?? character)

const withContent = (html: string, selector: string, value: string) =>
  html.replace(new RegExp(`(<meta (?:property|name)="${selector}" content=")[^"]*(")`), `$1${escaped(value)}$2`)

const personalised = (html: string, origin: string, login: string, name: string, year: number): string => {
  const title = `${name}'s ${year} on GitHub · gh-wrapped`
  const description = `See ${name}'s ${year} on GitHub as a story, then get yours.`
  const image = `${origin}/api/og?u=${login}&v=${PREVIEW_VERSION}`
  return [
    ['og:title', title],
    ['og:description', description],
    ['description', description],
    ['og:url', storyUrl(login, origin)],
    ['og:image', image],
    ['twitter:image', image],
  ]
    .reduce((page, [selector, value]) => withContent(page, selector as string, value as string), html)
    .replace(/<meta property="og:image:(width|height)"[^>]*>\s*/g, '')
    .replace(/<title>[^<]*<\/title>/, `<title>${escaped(title)}</title>`)
}

export async function GET(request: Request): Promise<Response> {
  const { origin, searchParams } = new URL(request.url)
  const login = (searchParams.get('u') ?? '').toLowerCase()
  const shell = await (await fetch(new URL('/index.html', origin))).text()
  const story = LOGIN.test(login) ? await readStory(login).catch(() => null) : null
  const html = story ? personalised(shell, origin, login, story.user.name.trim() || `@${story.user.login}`, story.year) : shell
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' },
  })
}
