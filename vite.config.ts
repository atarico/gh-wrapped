import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const PUBLISHED = 'https://gh-wrap.vercel.app'
const PRODUCTION = process.env.VERCEL_PROJECT_PRODUCTION_URL

const site = (): Plugin => ({
  name: 'site',
  transformIndexHtml: (html) => (PRODUCTION ? html.replaceAll(PUBLISHED, `https://${PRODUCTION}`) : html),
})

export default defineConfig({ plugins: [react(), site()] })
