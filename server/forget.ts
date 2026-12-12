import { clearCookie, readCookie } from './cookies.js'
import { TOKEN_COOKIE } from './oauth.js'

export type Intent = 'make' | 'forget'
export const FORGET_COOKIE = 'gh_wrapped_forget'

export type ForgetDeps = {
  viewerLogin: (token: string) => Promise<string>
  deleteStory: (login: string) => Promise<void>
  revokeToken: (token: string) => Promise<void>
}

export type ForgetResult = { status: number; body: { ok: true; login: string } | { error: 'signed-out' | 'failed' } }

const LANGUAGE = /^[a-z]{2}$/

export const intentOf = (asked: string | null): Intent => (asked === 'forget' ? 'forget' : 'make')

export const requestedIntent = (asked: string | null, site: string | null): Intent => (site === 'same-origin' ? intentOf(asked) : 'make')

export const stateOf = (id: string, asked: string | null, intent: Intent): string => {
  const requested = asked ?? ''
  const lang = LANGUAGE.test(requested) ? requested : 'en'
  return intent === 'forget' ? `${id}.${lang}.forget` : `${id}.${lang}`
}

export const intentOfState = (state: string): Intent => intentOf(state.split('.')[2] ?? null)

export const cookieFor = (intent: Intent): string => (intent === 'forget' ? FORGET_COOKIE : TOKEN_COOKIE)

export const forgetStory = async (token: string | null, deps: ForgetDeps): Promise<ForgetResult> => {
  if (!token) return { status: 401, body: { error: 'signed-out' } }
  try {
    const login = await deps.viewerLogin(token)
    await deps.deleteStory(login)
    return { status: 200, body: { ok: true, login: login.toLowerCase() } }
  } catch {
    return { status: 500, body: { error: 'failed' } }
  } finally {
    await deps.revokeToken(token)
  }
}

export const forgetRequest = async (request: Request, deps: ForgetDeps): Promise<ForgetResult & { clear: string | null }> => {
  const token = readCookie(request, FORGET_COOKIE)
  return { ...(await forgetStory(token, deps)), clear: token ? clearCookie(FORGET_COOKIE) : null }
}
