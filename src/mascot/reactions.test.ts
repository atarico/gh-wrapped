import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { SLIDE_IDS } from '../story/slides'
import type { Wrapped } from '../wrapped/types'
import { poseAt, walk } from './acts'
import { portraitFor, reactionFor } from './reactions'

const wrapped: Wrapped = JSON.parse(readFileSync(new URL('../../public/data/atarico.json', import.meta.url), 'utf8'))

const night: Wrapped = { ...wrapped, clock: { ...wrapped.clock, nightShare: 0.4 } }

const early: Wrapped = { ...wrapped, firstCommit: wrapped.firstCommit && { ...wrapped.firstCommit, at: Date.UTC(2026, 1, 1, 3), offset: 0 } }

test('every slide has a reaction and a portrait', () => {
  for (const id of SLIDE_IDS) {
    assert.ok(reactionFor(id, wrapped, 0.8).length > 0, id)
    assert.ok(portraitFor(id, wrapped).face, id)
  }
})

test('the closing slide reacts with love, like the organisations slide', () => {
  const sample = (id: 'thanks' | 'orgs') => reactionFor(id, wrapped, 0.8).map((step) => poseAt(step(0.8), 1.2))
  assert.deepEqual(sample('thanks'), sample('orgs'))
})

test('night owls doze on the clock slide and early birds on the first commit', () => {
  assert.deepEqual(portraitFor('clock', night), { face: 'sleep', emote: 'sleep' })
  assert.deepEqual(portraitFor('clock', { ...wrapped, clock: { ...wrapped.clock, nightShare: 0.1 } }), { face: 'happy' })
  assert.deepEqual(portraitFor('first-commit', early), { face: 'sleep', emote: 'sleep' })
  assert.deepEqual(portraitFor('first-commit', { ...wrapped, firstCommit: null }), { face: 'proud', emote: 'star' })
})

test('keeps the portraits of the slides without a special case', () => {
  assert.deepEqual(portraitFor('year', wrapped), { face: 'happy' })
  assert.deepEqual(portraitFor('thanks', wrapped), { face: 'happy' })
  assert.deepEqual(portraitFor('intro', wrapped), { face: 'love', emote: 'heart' })
  assert.deepEqual(portraitFor('repos', wrapped), { face: 'proud', flag: true })
})

test('a walk cycles stand, stepLeft, stand, stepRight', () => {
  const script = walk(0.2)(0.8)
  const legs = [0.01, 0.13, 0.26, 0.38].map((t) => poseAt(script, t).legs)
  assert.deepEqual(legs, ['stand', 'stepLeft', 'stand', 'stepRight'])
  assert.equal(poseAt(script, script.seconds).legs, 'stand')
})

test('a year walk starts away from home and steps towards it', () => {
  const [first] = reactionFor('year', wrapped, 0.8)
  const script = first!(0.8)
  assert.equal(poseAt(script, 0).x, 0.8)
  assert.equal(poseAt(script, script.seconds).x, 0.1)
})
