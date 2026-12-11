import '@fontsource-variable/hubot-sans'
import '@fontsource-variable/mona-sans'
import '@fontsource/monaspace-neon/400.css'
import '@fontsource/monaspace-neon/500.css'
import '@fontsource/monaspace-neon/600.css'
import { FONT } from './theme'

const facesOf = () => [`800 80px ${FONT.display}`, `400 40px ${FONT.text}`, `500 40px ${FONT.text}`, `600 40px ${FONT.mono}`, `500 40px ${FONT.mono}`, `400 40px ${FONT.mono}`]

export const fontsReady = (): Promise<unknown> => Promise.all(facesOf().map((face) => document.fonts.load(face)))
