import assert from 'node:assert/strict'
import { test } from 'node:test'
import { storyFrom } from './source'

const reply = (body: string, init: ResponseInit) => async () => new Response(body, init)

test('returns the story when the answer is json', async () => {
  const story = await storyFrom('/x', reply('{"year":2025}', { headers: { 'content-type': 'application/json' } }))
  assert.deepEqual(story, { year: 2025 })
})

test('returns null for a missing story, a non-json answer or a failed status', async () => {
  assert.equal(await storyFrom('/x', reply('{}', { status: 404, headers: { 'content-type': 'application/json' } })), null)
  assert.equal(await storyFrom('/x', reply('<html>', { headers: { 'content-type': 'text/html' } })), null)
})

test('returns null when fetch throws so the fallback can run', async () => {
  assert.equal(await storyFrom('/x', async () => Promise.reject(new TypeError('offline'))), null)
})
