export type Track = { id: string; title: string; artist: string; source: string; file: string }

export const TRACKS: readonly Track[] = [
  {
    id: 'wave-maker',
    title: 'Wave Maker',
    artist: 'HoliznaCC0',
    source: 'https://freemusicarchive.org/music/holiznacc0/public-domain-lofi',
    file: '/audio/wave-maker.mp3',
  },
  {
    id: 'city-in-the-rearview',
    title: 'City In The Rearview',
    artist: 'HoliznaCC0',
    source: 'https://freemusicarchive.org/music/holiznacc0/we-drove-all-night',
    file: '/audio/city-in-the-rearview.mp3',
  },
  {
    id: 'bubbles',
    title: 'Bubbles',
    artist: 'HoliznaCC0',
    source: 'https://freemusicarchive.org/music/holiznacc0/public-domain-lofi',
    file: '/audio/bubbles.mp3',
  },
]

const pickTrack = (): Track => {
  const asked = new URLSearchParams(location.search).get('track')
  return TRACKS.find((track) => track.id === asked) ?? (TRACKS[Math.floor(Math.random() * TRACKS.length)] as Track)
}

let picked: Track | undefined

const current = (): Track => (picked ??= pickTrack())

export const sessionTrack: Track = new Proxy({} as Track, { get: (_, key) => current()[key as keyof Track] })
