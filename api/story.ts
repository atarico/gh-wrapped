import { clearCookie, readCookie } from '../server/cookies.js'
import { TOKEN_COOKIE } from '../server/oauth.js'
import { revokeToken } from '../server/revoke.js'
import { YEAR, isFresh, readStory, saveStory } from '../server/stories.js'
import { LOGIN } from '../src/project.js'
import { generateWrapped, viewerLogin } from '../src/wrapped/generate.js'
import type { StoryEvent } from '../src/wrapped/progress.js'

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

export async function GET(request: Request): Promise<Response> {
  const login = new URL(request.url).searchParams.get('u') ?? ''
  if (!LOGIN.test(login)) return json({ error: 'invalid' }, 400)
  const story = await readStory(login)
  if (!story) return json({ error: 'missing' }, 404, { 'cache-control': 'no-store' })
  return json(story, 200, { 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' })
}

const NDJSON = 'application/x-ndjson; charset=utf-8'

const run = async (token: string, send: (event: StoryEvent) => void): Promise<void> => {
  const login = await viewerLogin(token)
  if (!(await isFresh(login))) {
    const { wrapped } = await generateWrapped(token, login, YEAR, (stage, done, total) => send({ type: 'stage', stage, done, total }))
    send({ type: 'stage', stage: 'saving', done: 0, total: 1 })
    await saveStory(wrapped)
    send({ type: 'stage', stage: 'saving', done: 1, total: 1 })
  }
  send({ type: 'ready', login: login.toLowerCase() })
}

export async function POST(request: Request): Promise<Response> {
  const token = readCookie(request, TOKEN_COOKIE)
  if (!token) return json({ error: 'signed-out' }, 401)
  const encoder = new TextEncoder()
  let listening = true
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StoryEvent) => {
        if (listening) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
      }
      try {
        await run(token, send)
      } catch (error) {
        console.error('story generation failed', error)
        send({ type: 'failed' })
      }
      if (listening) {
        listening = false
        controller.close()
      }
      await revokeToken(token)
    },
    cancel() {
      listening = false
    },
  })
  return new Response(body, { status: 200, headers: { 'content-type': NDJSON, 'cache-control': 'no-store', 'set-cookie': clearCookie(TOKEN_COOKIE) } })
}
