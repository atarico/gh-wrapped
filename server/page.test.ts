import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { personalised } from './page.js'

const SHELL = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const ORIGIN = 'https://gh-wrap.vercel.app'

const contentOf = (html: string, selector: string) => html.match(new RegExp(`<meta (?:property|name)="${selector}" content="([^"]*)"`))?.[1]

const titleOf = (html: string) => html.match(/<title>([^<]*)<\/title>/)?.[1]

const metaCount = (html: string) => html.match(/<meta /g)?.length ?? 0

const encoded = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

test('personalises the title, description, url and preview image', () => {
  const html = personalised(SHELL, ORIGIN, 'atarico', 'Agustín Tarico', 2026)
  assert.equal(titleOf(html), "Agustín Tarico's 2026 on GitHub · gh-wrapped")
  assert.equal(contentOf(html, 'og:title'), "Agustín Tarico's 2026 on GitHub · gh-wrapped")
  assert.equal(contentOf(html, 'og:description'), "See Agustín Tarico's 2026 on GitHub as a story, then get yours.")
  assert.equal(contentOf(html, 'description'), "See Agustín Tarico's 2026 on GitHub as a story, then get yours.")
  assert.equal(contentOf(html, 'og:url'), 'https://gh-wrap.vercel.app/atarico')
  assert.equal(contentOf(html, 'og:image'), 'https://gh-wrap.vercel.app/api/og?u=atarico&amp;v=3')
  assert.equal(contentOf(html, 'twitter:image'), 'https://gh-wrap.vercel.app/api/og?u=atarico&amp;v=3')
  assert.doesNotMatch(html, /og:image:(width|height)/)
})

for (const name of ['0;url=https://example.invalid/$2 http-equiv=refresh x=y', '$&', "$'", '$`', '$1', '$$', 'cash$', 'Ke$ha', 'a <b> & "c"']) {
  test(`keeps the display name ${JSON.stringify(name)} as plain text`, () => {
    const html = personalised(SHELL, ORIGIN, 'someone', name, 2026)
    const reference = personalised(SHELL, ORIGIN, 'someone', 'Someone', 2026)
    assert.equal(contentOf(html, 'og:title'), encoded(`${name}'s 2026 on GitHub · gh-wrapped`))
    assert.equal(contentOf(html, 'og:description'), encoded(`See ${name}'s 2026 on GitHub as a story, then get yours.`))
    assert.equal(titleOf(html), encoded(`${name}'s 2026 on GitHub · gh-wrapped`))
    assert.equal(metaCount(html), metaCount(reference))
    const tags = html.replace(/"[^"]*"/g, '""').match(/<meta [^>]*>/g) ?? []
    assert.equal(tags.filter((tag) => tag.includes('http-equiv')).length, 0)
  })
}
