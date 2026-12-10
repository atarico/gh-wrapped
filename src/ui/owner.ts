const KEY = 'gh-wrapped:me'

export const claim = (login: string) => {
  try {
    localStorage.setItem(KEY, login.toLowerCase())
  } catch {
    return
  }
}

export const owns = (login: string): boolean => {
  try {
    return localStorage.getItem(KEY) === login.toLowerCase()
  } catch {
    return false
  }
}
