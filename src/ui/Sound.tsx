import { sessionTrack } from '../sound/tracks'
import { useSound } from '../sound/useSound'

const WAVES = 'M11.5 5.2a4 4 0 0 1 0 5.6M13.4 3.3a6.6 6.6 0 0 1 0 9.4'
const MUTED = 'm11.2 6 3.6 4m0-4-3.6 4'

export function Sound({ label }: { label: string }) {
  const { on, toggle } = useSound(sessionTrack().file)

  return (
    <button type="button" className="sound" aria-label={label} aria-pressed={on} title={`${sessionTrack().title} · ${sessionTrack().artist}`} onClick={toggle}>
      <svg viewBox="0 0 16 16" aria-hidden>
        <path className="body" d="M2 6h2.4L8 3v10L4.4 10H2Z" />
        <path className="line" d={on ? WAVES : MUTED} />
      </svg>
    </button>
  )
}
