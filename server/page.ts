import { storyUrl } from '../src/project.js'

const PREVIEW_VERSION = 3

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

const escaped = (text: string) => text.replace(/[&<>"]/g, (character) => ENTITIES[character] ?? character)

const withContent = (html: string, selector: string, value: string) =>
  html.replace(new RegExp(`(<meta (?:property|name)="${selector}" content=")[^"]*(")`), (_match, open: string, close: string) => `${open}${escaped(value)}${close}`)

export const personalised = (html: string, origin: string, login: string, name: string, year: number): string => {
  const title = `${name}'s ${year} on GitHub · gh-wrapped`
  const description = `See ${name}'s ${year} on GitHub as a story, then get yours.`
  const image = `${origin}/api/og?u=${login}&v=${PREVIEW_VERSION}`
  return [
    ['og:title', title],
    ['og:description', description],
    ['description', description],
    ['og:url', storyUrl(login, origin)],
    ['og:image', image],
    ['twitter:image', image],
  ]
    .reduce((page, [selector, value]) => withContent(page, selector as string, value as string), html)
    .replace(/<meta property="og:image:(width|height)"[^>]*>\s*/g, '')
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escaped(title)}</title>`)
}
