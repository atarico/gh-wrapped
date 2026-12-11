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

export const release = (login: string) => {
  try {
    if (owns(login)) localStorage.removeItem(KEY)
  } catch {
    return
  }
}

const BUDDY_KEY = 'gh-wrapped:buddy'

export const buddyShown = (): boolean => {
  try {
    return localStorage.getItem(BUDDY_KEY) !== 'off'
  } catch {
    return true
  }
}

export const rememberBuddy = (on: boolean) => {
  try {
    localStorage.setItem(BUDDY_KEY, on ? 'on' : 'off')
  } catch {
    return
  }
}
