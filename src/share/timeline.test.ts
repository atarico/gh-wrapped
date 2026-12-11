import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FPS, beatOf, durationOf, framesOf, shotsOf, type Beat } from './timeline'

const SLIDE = 84
const TRANSITION = 12
const MAX_HOLD = FPS

test('durationOf and framesOf pin the slide timing', () => {
  assert.equal(durationOf(1), 5)
  assert.equal(durationOf(2), 8.5)
  assert.equal(durationOf(10), 36.5)
  assert.equal(durationOf(0), 5)
  assert.equal(framesOf(1), 120)
  assert.equal(framesOf(2), 204)
  assert.equal(framesOf(10), 876)
})

test('beatOf fades only in the last transition frames of non-last slides', () => {
  assert.deepEqual(beatOf(0, 3), { index: 0, seconds: 0, fade: 0 })
  assert.equal(beatOf(SLIDE - TRANSITION - 1, 3).fade, 0)
  assert.equal(beatOf(SLIDE - TRANSITION, 3).fade, 0)
  assert.equal(beatOf(SLIDE - TRANSITION + 1, 3).fade, 1 / TRANSITION)
  assert.equal(beatOf(SLIDE - 1, 3).fade, 11 / TRANSITION)
  assert.deepEqual(beatOf(SLIDE, 3), { index: 1, seconds: 0, fade: 0 })
})

test('the last slide never fades', () => {
  for (const slides of [1, 2, 5]) {
    for (let frame = (slides - 1) * SLIDE; frame < framesOf(slides); frame++) {
      const beat = beatOf(frame, slides)
      assert.equal(beat.index, slides - 1)
      assert.equal(beat.fade, 0)
    }
  }
})

test('shotsOf covers every frame exactly once and only holds still frames', () => {
  for (const slides of [1, 2, 7]) {
    const settled = (beat: Beat) => beat.fade === 0 && beat.seconds >= 1
    const shots = shotsOf(slides, settled)
    assert.equal(shots.reduce((sum, shot) => sum + shot.count, 0), framesOf(slides))
    let next = 0
    for (const shot of shots) {
      assert.equal(shot.frame, next)
      next += shot.count
      assert.ok(shot.count >= 1 && shot.count <= MAX_HOLD)
      if (shot.count === 1) continue
      for (let frame = shot.frame; frame < shot.frame + shot.count; frame++) {
        const beat = beatOf(frame, slides)
        assert.equal(beat.index, beatOf(shot.frame, slides).index)
        assert.ok(settled(beat))
        assert.equal(beat.fade, 0)
      }
    }
  }
})

test('shotsOf never holds when nothing is still', () => {
  const shots = shotsOf(3, () => false)
  assert.equal(shots.length, framesOf(3))
  assert.ok(shots.every((shot) => shot.count === 1))
})

test('shotsOf caps a hold at one second', () => {
  const shots = shotsOf(1, () => true)
  assert.deepEqual(shots.map((shot) => shot.count), [24, 24, 24, 24, 24])
})
