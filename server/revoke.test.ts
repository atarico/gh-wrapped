import assert from 'node:assert/strict'
import { test } from 'node:test'
import { revokeToken } from './revoke.js'

type Call = { url: string; init: RequestInit }

const setEnv = () => {
  process.env.GITHUB_CLIENT_ID = 'id'
  process.env.GITHUB_CLIENT_SECRET = 'secret'
}

test('revokes the token with the application credentials', async () => {
  setEnv()
  const calls: Call[] = []
  const fake = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return new Response(null, { status: 204 })
  }) as unknown as typeof fetch
  await revokeToken('gho_x', fake)
  assert.equal(calls.length, 1)
  assert.equal(calls[0]?.url, 'https://api.github.com/applications/id/token')
  assert.equal(calls[0]?.init.method, 'DELETE')
  const headers = calls[0]?.init.headers as Record<string, string>
  assert.equal(headers.authorization, `Basic ${Buffer.from('id:secret').toString('base64')}`)
  assert.equal(headers.accept, 'application/vnd.github+json')
  assert.equal(headers['x-github-api-version'], '2022-11-28')
  assert.deepEqual(JSON.parse(calls[0]?.init.body as string), { access_token: 'gho_x' })
  assert.ok(calls[0]?.init.signal)
})

test('swallows network errors', async () => {
  setEnv()
  const failing = (async () => {
    throw new Error('network down')
  }) as unknown as typeof fetch
  await assert.doesNotReject(revokeToken('gho_x', failing))
})

test('swallows missing settings', async () => {
  delete process.env.GITHUB_CLIENT_ID
  let called = false
  const fake = (async () => {
    called = true
    return new Response(null)
  }) as unknown as typeof fetch
  await assert.doesNotReject(revokeToken('gho_x', fake))
  assert.equal(called, false)
})
