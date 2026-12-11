import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createVideoStore, type Render } from './prerender'
import type { VideoInput, VideoOptions } from './video'

const INPUT: VideoInput = { frames: [], name: 'clip' }
const FILE = (name: string) => new File([], `${name}.mp4`)

type Call = { options: VideoOptions; finish: (file: File) => void; fail: () => void }

const rig = () => {
  const calls: Call[] = []
  const render: Render = (_input, options) =>
    new Promise<File>((resolve, reject) => {
      calls.push({ options, finish: resolve, fail: () => reject(new Error('boom')) })
    })
  const store = createVideoStore(render)
  const seen: (ReturnType<typeof store.snapshot>)[] = []
  store.subscribe(() => seen.push(store.snapshot()))
  return { calls, store, seen }
}

test('the same key does not start a second render', async () => {
  const { calls, store } = rig()
  const first = store.ensure('a', () => INPUT)
  store.ensure('a', () => INPUT)
  assert.equal(calls.length, 1)
  calls[0]?.finish(FILE('a'))
  await first
  await store.ensure('a', () => INPUT)
  assert.equal(calls.length, 1)
  assert.equal(store.snapshot()?.status, 'ready')
})

test('a new key aborts the old run and publishes the new one', async () => {
  const { calls, store } = rig()
  const first = store.ensure('a', () => INPUT)
  const second = store.ensure('b', () => INPUT)
  assert.equal(calls.length, 2)
  assert.equal(calls[0]?.options.signal.aborted, true)
  assert.deepEqual(store.snapshot(), { key: 'b', status: 'running', percent: 0 })
  calls[0]?.finish(FILE('a'))
  calls[1]?.finish(FILE('b'))
  await Promise.all([first, second])
  assert.equal(store.snapshot()?.key, 'b')
  assert.equal(store.snapshot()?.status, 'ready')
})

test('progress from a stale run is ignored', () => {
  const { calls, store } = rig()
  store.ensure('a', () => INPUT)
  store.ensure('b', () => INPUT)
  calls[0]?.options.onProgress(0.9)
  assert.deepEqual(store.snapshot(), { key: 'b', status: 'running', percent: 0 })
  calls[1]?.options.onProgress(0.5)
  assert.deepEqual(store.snapshot(), { key: 'b', status: 'running', percent: 50 })
})

test('a failure is published only for the current run', async () => {
  const { calls, store } = rig()
  const first = store.ensure('a', () => INPUT)
  const second = store.ensure('b', () => INPUT)
  calls[0]?.fail()
  await first
  assert.equal(store.snapshot()?.status, 'running')
  calls[1]?.fail()
  await second
  assert.deepEqual(store.snapshot(), { key: 'b', status: 'failed' })
})

test('a result that finishes after being aborted is not published', async () => {
  const { calls, store } = rig()
  const run = store.ensure('a', () => INPUT)
  store.stop()
  calls[0]?.finish(FILE('a'))
  await run
  assert.equal(store.snapshot(), null)
})

test('stop publishes null while running and keeps a finished file', async () => {
  const { calls, store, seen } = rig()
  const run = store.ensure('a', () => INPUT)
  store.stop()
  assert.equal(store.snapshot(), null)
  assert.equal(seen.at(-1), null)
  calls[0]?.finish(FILE('a'))
  await run
  const again = store.ensure('a', () => INPUT)
  calls[1]?.finish(FILE('a'))
  await again
  store.stop()
  assert.equal(store.snapshot()?.status, 'ready')
})

test('background requests do not retry a failed render', async () => {
  const { calls, store } = rig()
  const run = store.ensure('a', () => INPUT)
  calls[0]?.fail()
  await run
  await store.ensure('a', () => INPUT)
  assert.equal(calls.length, 1)
  assert.equal(store.snapshot()?.status, 'failed')
})

test('a foreground request renders again after a failed background render', async () => {
  const { calls, store } = rig()
  const run = store.ensure('a', () => INPUT)
  calls[0]?.fail()
  await run
  const retry = store.ensure('a', () => INPUT, { background: false })
  assert.equal(calls.length, 2)
  assert.equal(calls[1]?.options.background, false)
  assert.equal(store.priority(), 'foreground')
  calls[1]?.finish(FILE('a'))
  await retry
  assert.equal(store.snapshot()?.status, 'ready')
})

test('a foreground request reuses the running render and raises its priority', () => {
  const { calls, store } = rig()
  store.ensure('a', () => INPUT)
  assert.equal(calls[0]?.options.background, true)
  assert.equal(store.priority(), 'background')
  store.ensure('a', () => INPUT, { background: false })
  assert.equal(calls.length, 1)
  assert.equal(store.priority(), 'foreground')
})

test('a later background request does not lower the priority', () => {
  const { store } = rig()
  store.ensure('a', () => INPUT, { background: false })
  store.ensure('a', () => INPUT)
  assert.equal(store.priority(), 'foreground')
})
