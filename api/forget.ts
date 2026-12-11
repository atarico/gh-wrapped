import { clearCookie, readCookie } from '../server/cookies.js'
import { forgetStory } from '../server/forget.js'
import { TOKEN_COOKIE } from '../server/oauth.js'
import { revokeToken } from '../server/revoke.js'
import { deleteStory } from '../server/stories.js'
import { viewerLogin } from '../src/wrapped/generate.js'

export async function POST(request: Request): Promise<Response> {
  const token = readCookie(request, TOKEN_COOKIE)
  const { status, body } = await forgetStory(token, { viewerLogin, deleteStory, revokeToken })
  const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' })
  if (token) headers.set('set-cookie', clearCookie(TOKEN_COOKIE))
  return new Response(JSON.stringify(body), { status, headers })
}
