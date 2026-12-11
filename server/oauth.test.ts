import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exchangeCode, tokenFrom } from './oauth.js'

const request = new Request('https://gh-wrap.vercel.app/api/auth/callback?code=c&state=s')

const replying = (payload: unknown): typeof fetch => (async () => new Response(JSON.stringify(payload))) as typeof fetch

const withEnv = async (run: () => Promise<void>) => {
  process.env.GITHUB_CLIENT_ID = 'id'
  process.env.GITHUB_CLIENT_SECRET = 'secret'
  await run()
}

test('accepts a token with an empty scope', () => {
  assert.equal(tokenFrom({ access_token: 'gho_x', scope: '' }), 'gho_x')
})

test('accepts a token when no scope is reported', () => {
  assert.equal(tokenFrom({ access_token: 'gho_x' }), 'gho_x')
})

test('rejects a token that carries any scope', () => {
  assert.equal(tokenFrom({ access_token: 'gho_x', scope: 'repo' }), null)
  assert.equal(tokenFrom({ access_token: 'gho_x', scope: 'read:user,repo' }), null)
})

test('has no token when the exchange returns an error', () => {
  assert.equal(tokenFrom({}), null)
})

test('exchanges the code and returns the token', () =>
  withEnv(async () => {
    assert.equal(await exchangeCode(request, 'c', replying({ access_token: 'gho_x', scope: '' })), 'gho_x')
  }))

test('fails the exchange when the token has scopes', () =>
  withEnv(async () => {
    assert.equal(await exchangeCode(request, 'c', replying({ access_token: 'gho_x', scope: 'repo' })), null)
  }))

test('sends a timeout signal with the exchange', () =>
  withEnv(async () => {
    let signal: AbortSignal | null | undefined
    const spy = (async (_url: unknown, init?: RequestInit) => {
      signal = init?.signal
      return new Response(JSON.stringify({ access_token: 'gho_x', scope: '' }))
    }) as typeof fetch
    await exchangeCode(request, 'c', spy)
    assert.ok(signal)
  }))
