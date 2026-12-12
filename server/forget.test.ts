import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FORGET_COOKIE, cookieFor, forgetRequest, forgetStory, intentOfState, requestedIntent, stateOf, type ForgetDeps } from './forget.js'
import { TOKEN_COOKIE } from './oauth.js'

const fakes = (overrides: Partial<ForgetDeps> = {}) => {
  const calls = { deleted: [] as string[], revoked: [] as string[] }
  const deps: ForgetDeps = {
    viewerLogin: async () => 'Octo-Cat',
    deleteStory: async (login) => {
      calls.deleted.push(login)
    },
    revokeToken: async (token) => {
      calls.revoked.push(token)
    },
    ...overrides,
  }
  return { deps, calls }
}

test('deletes only the story of the token owner and revokes the token', async () => {
  const { deps, calls } = fakes()
  const result = await forgetStory('gho_secret', deps)
  assert.equal(result.status, 200)
  assert.deepEqual(result.body, { ok: true, login: 'octo-cat' })
  assert.deepEqual(calls.deleted, ['Octo-Cat'])
  assert.deepEqual(calls.revoked, ['gho_secret'])
})

test('answers 401 without a token and touches nothing', async () => {
  const { deps, calls } = fakes()
  const result = await forgetStory(null, deps)
  assert.equal(result.status, 401)
  assert.deepEqual(result.body, { error: 'signed-out' })
  assert.deepEqual(calls, { deleted: [], revoked: [] })
})

test('revokes the token and answers a generic failure when the delete throws', async () => {
  const { deps, calls } = fakes({
    deleteStory: async () => {
      throw new Error('db down gho_secret')
    },
  })
  const result = await forgetStory('gho_secret', deps)
  assert.equal(result.status, 500)
  assert.deepEqual(result.body, { error: 'failed' })
  assert.deepEqual(calls.revoked, ['gho_secret'])
  assert.ok(!JSON.stringify(result).includes('gho_secret'))
})

test('does not delete anything when the login cannot be resolved, and still revokes', async () => {
  const { deps, calls } = fakes({
    viewerLogin: async () => {
      throw new Error('bad credentials')
    },
  })
  const result = await forgetStory('gho_secret', deps)
  assert.equal(result.status, 500)
  assert.deepEqual(calls.deleted, [])
  assert.deepEqual(calls.revoked, ['gho_secret'])
})

test('keeps today\'s state for sign-in and carries forget only when asked', () => {
  assert.equal(stateOf('id', 'es', 'make'), 'id.es')
  assert.equal(stateOf('id', 'zz9', 'make'), 'id.en')
  assert.equal(stateOf('id', 'ja', 'forget'), 'id.ja.forget')
})

test('reads the intent from the state, anything unknown means make', () => {
  assert.equal(intentOfState('id.es.forget'), 'forget')
  assert.equal(intentOfState('id.es'), 'make')
  assert.equal(intentOfState('id.es.other'), 'make')
  assert.equal(intentOfState('id.es.FORGET'), 'make')
  assert.equal(intentOfState(''), 'make')
})

test('only honours forget when the sign-in starts from this site', () => {
  assert.equal(requestedIntent('forget', 'same-origin'), 'forget')
  assert.equal(requestedIntent('forget', 'cross-site'), 'make')
  assert.equal(requestedIntent('forget', 'same-site'), 'make')
  assert.equal(requestedIntent('forget', 'none'), 'make')
  assert.equal(requestedIntent('forget', null), 'make')
  assert.equal(requestedIntent(null, 'same-origin'), 'make')
  assert.equal(requestedIntent('other', 'same-origin'), 'make')
})

test('deletes only with the token of a forget sign-in', async () => {
  assert.deepEqual([cookieFor('forget'), cookieFor('make')], [FORGET_COOKIE, TOKEN_COOKIE])
  const post = (cookie: string) => new Request('https://gh-wrap.vercel.app/api/forget', { method: 'POST', headers: { cookie } })
  const normal = fakes()
  assert.deepEqual(await forgetRequest(post(`${TOKEN_COOKIE}=make`), normal.deps), { status: 401, body: { error: 'signed-out' }, clear: null })
  const own = fakes()
  const done = await forgetRequest(post(`${TOKEN_COOKIE}=make; ${FORGET_COOKIE}=forget`), own.deps)
  assert.deepEqual([done.status, normal.calls.deleted, own.calls.deleted, own.calls.revoked], [200, [], ['Octo-Cat'], ['forget']])
  assert.match(done.clear ?? '', new RegExp(`^${FORGET_COOKIE}=;`))
})
