import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Wrapped } from '../wrapped/types'
import { LOCALES, type Locale } from './locale'
import { buildSlides, thanksSlide, slideText } from './slides'

const wrapped: Wrapped = JSON.parse(readFileSync(new URL('../../public/data/atarico.json', import.meta.url), 'utf8'))

const REGIONS: Record<Locale, string> = { en: 'en-US', es: 'es-419', pt: 'pt-BR', zh: 'zh-CN', ja: 'ja-JP' }

const idsOf = (value: Wrapped, locale: Locale) => buildSlides(value, locale, REGIONS[locale]).map((slide) => slide.id)

const quiet = (value: Wrapped): Wrapped => ({ ...value, clock: { ...value.clock, hours: value.clock.hours.map(() => 0), peakHour: 0 } })

for (const locale of LOCALES) {
  test(`builds the same slide sequence in ${locale}`, () => {
    assert.deepEqual(idsOf(wrapped, locale), idsOf(wrapped, 'en'))
  })

  test(`has no broken text in ${locale}`, () => {
    const slides = [...buildSlides(wrapped, locale, REGIONS[locale]), thanksSlide(locale, true), thanksSlide(locale, false)]
    for (const slide of slides) assert.doesNotMatch(JSON.stringify(slide), /undefined|NaN|\[object/, `${slide.id} in ${locale}`)
    assert.ok(slides.every((slide) => slideText(slide).length > 0))
  })
}

test('lists the fixture slides in story order', () => {
  assert.deepEqual(idsOf(wrapped, 'en'), [
    'intro',
    'first-commit',
    'year',
    'streak',
    'month',
    'clock',
    'languages',
    'repos',
    'trail',
    'orgs',
    'external',
    'stars',
    'achievements',
    'archetype',
  ])
})

test('skips the clock slide when there are no commits to count', () => {
  const ids = idsOf(quiet(wrapped), 'en')
  assert.ok(!ids.includes('clock'))
  assert.ok(ids.includes('month'))
})

test('keeps the clock slide when commits exist', () => {
  assert.ok(idsOf(wrapped, 'en').includes('clock'))
})
