import assert from 'node:assert/strict'
import { test } from 'node:test'
import { easeOut } from './ease'

test('easeOut is a clamped cubic ease-out', () => {
  assert.equal(easeOut(0), 0)
  assert.equal(easeOut(1), 1)
  assert.equal(easeOut(0.5), 0.875)
  assert.equal(easeOut(-3), 0)
  assert.equal(easeOut(7), 1)
  assert.equal(easeOut(0.25), 1 - 0.75 ** 3)
})
