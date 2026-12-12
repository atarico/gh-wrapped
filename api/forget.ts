import { forgetRequest } from '../server/forget.js'
import { revokeToken } from '../server/revoke.js'
import { deleteStory } from '../server/stories.js'
import { viewerLogin } from '../src/wrapped/generate.js'

export async function POST(request: Request): Promise<Response> {
  const { status, body, clear } = await forgetRequest(request, { viewerLogin, deleteStory, revokeToken })
  const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' })
  if (clear) headers.set('set-cookie', clear)
  return new Response(JSON.stringify(body), { status, headers })
}
