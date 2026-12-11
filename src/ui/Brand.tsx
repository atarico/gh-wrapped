import { MARK_LEVELS } from '../render/marks'
const COLORS = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353']
const CELL = 8
const GAP = 3
const RADIUS = 2
const SIZE = CELL * 3 + GAP * 2
const NAME = 'gh-wrapped'

export function Mark({ size }: { size?: number }) {
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={size} height={size} aria-hidden>
      {MARK_LEVELS.map((level, index) => (
        <rect key={index} x={(index % 3) * (CELL + GAP)} y={Math.floor(index / 3) * (CELL + GAP)} width={CELL} height={CELL} rx={RADIUS} fill={COLORS[level]} />
      ))}
    </svg>
  )
}

export function Brand({ large = false }: { large?: boolean }) {
  return (
    <a className="brand" href="/" data-large={large}>
      <Mark />
      <span>{NAME}</span>
    </a>
  )
}
