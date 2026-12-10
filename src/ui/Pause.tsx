const PAUSED = 'M5 3.2v9.6L12.5 8Z'
const RUNNING = 'M4.5 3h2.4v10H4.5Zm4.6 0h2.4v10H9.1Z'

export function Pause({ label, paused, onToggle }: { label: string; paused: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="pause" aria-label={label} aria-pressed={paused} title={label} onClick={onToggle}>
      <svg viewBox="0 0 16 16" aria-hidden>
        <path d={paused ? PAUSED : RUNNING} />
      </svg>
    </button>
  )
}
