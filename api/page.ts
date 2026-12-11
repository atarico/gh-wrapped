import { personalised } from '../server/page.js'
import { readStory } from '../server/stories.js'
import { SHELL_TIMEOUT, within } from '../server/timeout.js'
import { LOGIN } from '../src/project.js'

export async function GET(request: Request): Promise<Response> {
  const { origin, searchParams } = new URL(request.url)
  const login = (searchParams.get('u') ?? '').toLowerCase()
  const shell = await (await fetch(new URL('/index.html', origin), { signal: within(SHELL_TIMEOUT) })).text()
  const story = LOGIN.test(login) ? await readStory(login).catch(() => null) : null
  const html = story ? personalised(shell, origin, login, story.user.name.trim() || `@${story.user.login}`, story.year) : shell
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' },
  })
}
