export const LOGIN = /^[a-z\d](?:[a-z\d-]{0,38})$/i

export const storyUrl = (login: string, site = location.origin) => `${site}/${login.toLowerCase()}`
