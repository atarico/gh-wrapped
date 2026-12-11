import { setCookie } from '../../server/cookies.js'
import { requestedIntent, stateOf } from '../../server/forget.js'
import { STATE_COOKIE, STATE_SECONDS, authorizeUrl } from '../../server/oauth.js'

export function GET(request: Request): Response {
  const params = new URL(request.url).searchParams
  const state = stateOf(crypto.randomUUID(), params.get('lang'), requestedIntent(params.get('intent'), request.headers.get('sec-fetch-site')))
  return new Response(null, {
    status: 302,
    headers: { location: authorizeUrl(request, state), 'set-cookie': setCookie(STATE_COOKIE, state, STATE_SECONDS), 'cache-control': 'no-store' },
  })
}
