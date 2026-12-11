import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MARK_LEVELS, levelsOf } from './marks'

test('the logo grid is the nine-cell pattern', () => {
  assert.deepEqual(MARK_LEVELS, [1, 3, 4, 0, 2, 3, 1, 0, 2])
})

test('levelsOf maps counts to quartile levels', () => {
  const level = levelsOf([0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map(level), [0, 1, 1, 2, 2, 3, 3, 4, 4])
})

test('levelsOf ignores empty days and handles no activity', () => {
  assert.equal(levelsOf([])(5), 4)
  assert.equal(levelsOf([0, 0])(0), 0)
  assert.equal(levelsOf([4])(4), 1)
})
