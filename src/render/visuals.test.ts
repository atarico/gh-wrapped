import assert from 'node:assert/strict'
import { test } from 'node:test'
import { revealedAt } from './visuals'

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} !== ${expected}`)

test('revealedAt: each visual kind keeps its own wave timing', () => {
  near(revealedAt({ kind: 'clock', hours: new Array(24).fill(0), peak: 0, dial: [] }), (1 + 23 / 60) / 1.6)
  near(revealedAt({ kind: 'clock', hours: [0], peak: 0, dial: [] }), 1 / 1.6)
  near(revealedAt({ kind: 'avatar', url: '' }), 1 / 1.5)
  near(revealedAt({ kind: 'badges', items: [{ url: '', tier: 1 }, { url: '', tier: 2 }, { url: '', tier: 3 }] }), (1 + 2 / 5) / 2)
  near(revealedAt({ kind: 'logo', url: '' }), 0)
  near(revealedAt({ kind: 'months', totals: new Array(12).fill(0), peak: 0, months: [] }), (1 + 11 / 16) / 1.8)
  near(revealedAt({ kind: 'year', year: 2026, days: [], months: [] }), (1 + 365 / 300) / 2.2)
  near(revealedAt({ kind: 'emblem', archetype: 'starter' }), (1 + Math.hypot(3, 3) / 4.3) / 1.8)
})
