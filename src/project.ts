export const REPOSITORY = {
  slug: 'camilocbarrera/git2026',
  url: 'https://github.com/camilocbarrera/git2026',
  api: 'https://api.github.com/repos/camilocbarrera/git2026',
} as const

export const LOGIN = /^[a-z\d](?:[a-z\d-]{0,38})$/i

export const storyUrl = (login: string, site = location.origin) => `${site}/${login.toLowerCase()}`
