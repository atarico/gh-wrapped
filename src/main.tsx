import { Analytics } from '@vercel/analytics/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { LOGIN } from './project'
import { applyScript } from './render/theme'
import { detectLocale } from './story/locale'
import { App, type Boot } from './ui/App'
import './ui/styles.css'

const bootOf = (): Boot => {
  const locale = detectLocale()
  const params = new URLSearchParams(location.search)
  const named = (params.get('u') ?? location.pathname.slice(1)).trim().toLowerCase()
  document.documentElement.lang = locale
  applyScript(locale)
  return { locale, login: LOGIN.test(named) ? named : '', make: params.has('make'), failed: params.has('failed'), forget: params.has('forget') }
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App boot={bootOf()} />
    <Analytics />
  </StrictMode>,
)
