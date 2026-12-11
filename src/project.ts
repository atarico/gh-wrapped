export const REPOSITORY = {
  url: 'https://github.com/atarico/gh-wrapped',
  api: 'https://api.github.com/repos/atarico/gh-wrapped',
} as const

export const YEAR = 2026

export const AUTHOR = {
  handle: 'atarico',
  url: 'https://github.com/atarico',
  linkedin: 'https://www.linkedin.com/in/agustin-tarico/',
} as const

export const LOGIN = /^[a-z\d](?:[a-z\d-]{0,38})$/i

export const storyUrl = (login: string, site = location.origin) => `${site}/${login.toLowerCase()}`
