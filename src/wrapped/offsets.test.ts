import assert from 'node:assert/strict'
import { test } from 'node:test'
import { authoredByHand, offsetAt, offsetFromHead, spread, withoutStrays } from './offsets.js'
import type { Commit } from './types.js'

const sample = (at: number, offset: number) => ({ at, offset })

test('reads a positive and a negative offset from the patch head', () => {
  assert.deepEqual(offsetFromHead('From x\nDate: Mon, 1 Jan 2026 10:00:00 +0530\n', 7), sample(7, 330))
  assert.deepEqual(offsetFromHead('Date: Mon, 1 Jan 2026 10:00:00 -0300\n', 7), sample(7, -180))
  assert.equal(offsetFromHead('no date here', 7), null)
})

test('spreads items evenly and keeps short lists whole', () => {
  assert.deepEqual(spread([1, 2, 3], 5), [1, 2, 3])
  assert.deepEqual(spread([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3), [0, 5, 10])
})

test('drops a lone zero offset between two equal non-zero ones', () => {
  assert.deepEqual(withoutStrays([sample(1, 60), sample(2, 0), sample(3, 60)]), [sample(1, 60), sample(3, 60)])
  assert.deepEqual(withoutStrays([sample(1, 0), sample(2, 0), sample(3, 0)]).length, 3)
  assert.deepEqual(withoutStrays([sample(1, 60), sample(2, 0), sample(3, 120)]).length, 3)
})

test('uses the nearest sample and zero without samples', () => {
  assert.equal(offsetAt([], 5), 0)
  assert.equal(offsetAt([sample(0, 60), sample(100, -180)], 70), -180)
  assert.equal(offsetAt([sample(0, 60), sample(100, -180)], 50), 60)
})

test('keeps hand authored commits in time order', () => {
  const commit = (at: number, message: string): Commit => ({ repo: 'a/b', sha: String(at), message, at, additions: 0, deletions: 0 })
  const kept = authoredByHand([commit(3, 'b'), commit(2, 'Merge pull request #1'), commit(1, 'Merge branch x'), commit(0, 'a')])
  assert.deepEqual(kept.map((item) => item.at), [0, 3])
})
