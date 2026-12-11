import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scoreArchetypes, type Traits } from './archetypes.js'

const calm: Traits = { repos: 0, topShare: 0, nightShare: 0, weekendShare: 0, reviewRatio: 0, activeDays: 0 }

test('picks the highest scoring archetype', () => {
  assert.equal(scoreArchetypes({ ...calm, nightShare: 0.2 }).id, 'night')
  assert.equal(scoreArchetypes({ ...calm, reviewRatio: 0.2 }).id, 'reviewer')
})

test('breaks ties by archetype order', () => {
  assert.equal(scoreArchetypes(calm).id, 'starter')
  assert.equal(scoreArchetypes({ ...calm, nightShare: 0.25, weekendShare: 0.35 }).id, 'night')
  assert.equal(scoreArchetypes({ ...calm, weekendShare: 0.35, reviewRatio: 0.25, activeDays: 250 }).id, 'weekender')
})

test('caps scores at three and rounds to three decimals', () => {
  const { scores } = scoreArchetypes({ ...calm, nightShare: 5, topShare: 0.1 })
  assert.equal(scores.night, 3)
  assert.equal(scores.finisher, 0.167)
})
