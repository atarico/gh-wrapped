export const SITE = 'https://git2026.com'

export const DOMAIN = new URL(SITE).host

export const REPOSITORY = {
  slug: 'atarico/git2026',
  url: 'https://github.com/atarico/git2026',
  api: 'https://api.github.com/repos/atarico/git2026',
} as const

export const LOGIN = /^[a-z\d](?:[a-z\d-]{0,38})$/i

export const storyUrl = (login: string) => `${SITE}/${login.toLowerCase()}`
