import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { StoryEvent } from '../wrapped/progress'
import { readEvents } from './events'

const streamOf = (chunks: string[]) => {
  const encoder = new TextEncoder()
  return new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)))
      controller.close()
    },
  })
}

const collect = async (chunks: string[]) => {
  const seen: unknown[] = []
  await readEvents(streamOf(chunks), (event: StoryEvent) => seen.push(event))
  return seen
}

test('reads one event per line', async () => {
  assert.deepEqual(await collect(['{"a":1}\n{"a":2}\n']), [{ a: 1 }, { a: 2 }])
})

test('joins a line split across chunks', async () => {
  assert.deepEqual(await collect(['{"a":', '1}\n{"a"', ':2}\n']), [{ a: 1 }, { a: 2 }])
})

test('reads a trailing line without a newline', async () => {
  assert.deepEqual(await collect(['{"a":1}\n{"a":2}']), [{ a: 1 }, { a: 2 }])
})

test('skips blank lines', async () => {
  assert.deepEqual(await collect(['\n{"a":1}\n\n  \n']), [{ a: 1 }])
})

test('keeps multibyte characters split across chunks', async () => {
  const bytes = new TextEncoder().encode('{"a":"ñ"}\n')
  const cut = bytes.indexOf(0xc3) + 1
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, cut))
      controller.enqueue(bytes.slice(cut))
      controller.close()
    },
  })
  const seen: unknown[] = []
  await readEvents(body, (event) => seen.push(event))
  assert.deepEqual(seen, [{ a: 'ñ' }])
})
