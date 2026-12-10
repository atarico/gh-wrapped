import { storyUrl } from '../project'
import type { Copy } from '../story/copy'

const X_INTENT = 'https://x.com/intent/post'
const LINKEDIN_INTENT = 'https://www.linkedin.com/sharing/share-offsite/'

const intent = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams(params)}`

export const xIntent = (ui: Copy['ui'], login: string, year: number, own: boolean) => {
  const url = storyUrl(login)
  return intent(X_INTENT, own ? { text: ui.shareText(year), url } : { url })
}

export const linkedinIntent = (login: string) => intent(LINKEDIN_INTENT, { url: storyUrl(login) })
