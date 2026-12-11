import assert from 'node:assert/strict'
import { test } from 'node:test'
import { embeddedAvatar } from './avatar.js'

const GOOD = 'https://avatars.githubusercontent.com/u/1?v=4'

const image = (type = 'image/png') => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': type } })

test('embeds an avatar from the GitHub avatar host', async () => {
  let requested = ''
  let signal: AbortSignal | null | undefined
  const fake = (async (url: string, init: RequestInit) => {
    requested = url
    signal = init.signal
    return image()
  }) as unknown as typeof fetch
  const result = await embeddedAvatar(GOOD, fake)
  assert.equal(requested, `${GOOD}&s=144`)
  assert.ok(signal)
  assert.equal(result, `data:image/png;base64,${Buffer.from([1, 2, 3]).toString('base64')}`)
})

for (const url of ['https://evil.example/a.png?v=4', 'http://avatars.githubusercontent.com/u/1?v=4', 'https://avatars.githubusercontent.com.evil.example/u/1?v=4', 'not a url', 'http://169.254.169.254/latest?x=1']) {
  test(`does not fetch ${url}`, async () => {
    let called = false
    const fake = (async () => {
      called = true
      return image()
    }) as unknown as typeof fetch
    const result = await embeddedAvatar(url, fake)
    assert.equal(called, false)
    assert.match(result, /^data:image\/svg\+xml;base64,/)
  })
}

test('falls back when the fetch fails', async () => {
  const failing = (async () => {
    throw new Error('timeout')
  }) as unknown as typeof fetch
  assert.match(await embeddedAvatar(GOOD, failing), /^data:image\/svg\+xml;base64,/)
})

test('falls back when the response is not an image', async () => {
  const fake = (async () => image('text/html')) as unknown as typeof fetch
  assert.match(await embeddedAvatar(GOOD, fake), /^data:image\/svg\+xml;base64,/)
})

test('falls back when the response is an error', async () => {
  const fake = (async () => new Response('no', { status: 404, headers: { 'content-type': 'image/png' } })) as unknown as typeof fetch
  assert.match(await embeddedAvatar(GOOD, fake), /^data:image\/svg\+xml;base64,/)
})
