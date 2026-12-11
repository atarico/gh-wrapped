import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Copy } from '../story/copy'
import { doneText, initialShare, labelOf, shareReducer, type Destination, type ShareEvent, type ShareState } from './shareState'

const FILE = new File([], 'clip.mp4')

const run = (events: ShareEvent[], from: ShareState = initialShare) => events.reduce(shareReducer, from)

const ui = new Proxy({}, { get: (_target, key) => `ui.${String(key)}` }) as Copy['ui']

test('picking shows a busy task and remembers who is waiting', () => {
  const state = run([{ type: 'picked', destination: 'x', percent: 0, wait: true }])
  assert.deepEqual(state, { task: { status: 'busy', percent: 0 }, waiting: 'x', delivering: false })
})

test('picking without waiting clears the waiting destination', () => {
  const state = run([{ type: 'picked', destination: 'x', percent: 0, wait: true }, { type: 'picked', destination: 'link', percent: null, wait: false }])
  assert.deepEqual(state, { task: { status: 'busy', percent: null }, waiting: null, delivering: false })
})

test('progress updates the percent and keeps the waiting destination', () => {
  const state = run([{ type: 'picked', destination: 'download', percent: 0, wait: true }, { type: 'progress', percent: 42 }])
  assert.deepEqual(state.task, { status: 'busy', percent: 42 })
  assert.equal(state.waiting, 'download')
})

test('a shareable render becomes ready for the share button', () => {
  const state = run([{ type: 'picked', destination: 'native', percent: 0, wait: true }, { type: 'rendered', file: FILE, destination: 'native', shareable: true }])
  assert.deepEqual(state, { task: { status: 'ready', file: FILE, destination: 'native' }, waiting: null, delivering: false })
})

test('a render handed over at once stays busy until delivered', () => {
  const state = run([{ type: 'picked', destination: 'download', percent: 0, wait: true }, { type: 'rendered', file: FILE, destination: 'download', shareable: false }])
  assert.deepEqual(state, { task: { status: 'busy', percent: 0 }, waiting: null, delivering: false })
})

test('delivering marks the hand-over and delivered finishes it', () => {
  const handing = run([{ type: 'handing' }])
  assert.equal(handing.delivering, true)
  const done = run([{ type: 'delivered', text: 'Saved' }], handing)
  assert.deepEqual(done, { task: { status: 'done', text: 'Saved' }, waiting: null, delivering: false })
})

test('declining a hand-over keeps a ready task so the user can retry', () => {
  const ready = run([{ type: 'rendered', file: FILE, destination: 'native', shareable: true }, { type: 'handing' }])
  const state = run([{ type: 'declined' }], ready)
  assert.equal(state.delivering, false)
  assert.equal(state.task.status, 'ready')
})

test('cancelled returns to idle and stops waiting', () => {
  const state = run([{ type: 'picked', destination: 'x', percent: 0, wait: true }, { type: 'cancelled' }])
  assert.deepEqual(state, initialShare)
})

test('failed shows the failure and stops waiting', () => {
  const state = run([{ type: 'picked', destination: 'x', percent: 0, wait: true }, { type: 'failed' }])
  assert.deepEqual(state, { task: { status: 'failed' }, waiting: null, delivering: false })
})

test('the done text follows the destination and scope', () => {
  const expected: [Destination, 'slide' | 'story', string][] = [
    ['instagram', 'slide', 'ui.savedInstagram'],
    ['instagram', 'story', 'ui.savedInstagram'],
    ['linkedin', 'slide', 'ui.linkedinImage'],
    ['linkedin', 'story', 'ui.linkedinVideo'],
    ['x', 'slide', 'ui.xImage'],
    ['x', 'story', 'ui.xVideo'],
    ['native', 'story', 'ui.saved'],
    ['link', 'slide', 'ui.saved'],
    ['download', 'story', 'ui.saved'],
  ]
  for (const [destination, scope, text] of expected) assert.equal(doneText(ui, 'saved', destination, scope), text)
  assert.equal(doneText(ui, 'shared', 'x', 'story'), 'ui.shared')
})

test('labels depend on the destination, scope and native sharing', () => {
  assert.equal(labelOf(ui, 'instagram', 'slide', true), 'Instagram')
  assert.equal(labelOf(ui, 'linkedin', 'slide', false), 'LinkedIn')
  assert.equal(labelOf(ui, 'linkedin', 'slide', true), 'ui.postLinkedin')
  assert.equal(labelOf(ui, 'x', 'story', false), 'X')
  assert.equal(labelOf(ui, 'x', 'story', true), 'ui.postX')
  assert.equal(labelOf(ui, 'native', 'story', true), 'ui.shareVideo')
  assert.equal(labelOf(ui, 'native', 'slide', true), 'ui.shareImage')
  assert.equal(labelOf(ui, 'link', 'slide', false), 'ui.copyLink')
  assert.equal(labelOf(ui, 'download', 'story', false), 'ui.download')
})
