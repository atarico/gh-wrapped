import { useEffect, useState } from 'react'
import { REPOSITORY } from '../project'

const STAR = 'M8 .9 9.88 5.81 15.13 6.08 11.04 9.39 12.41 14.47 8 11.6 3.59 14.47 4.96 9.39.87 6.08 6.12 5.81Z'

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

const readStars = async (): Promise<number | null> => {
  const response = await fetch('/api/stars')
  if (!response.ok || !response.headers.get('content-type')?.includes('json')) return null
  return ((await response.json()) as { stars: number | null }).stars
}

let counted: Promise<number | null> | null = null

const stars = (): Promise<number | null> => (counted ??= readStars())

export function Star({ label, compact: brief = false }: { label: string; compact?: boolean }) {
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    stars().then(setCount, () => setCount(null))
  }, [])

  return (
    <a className="star" href={REPOSITORY.url} target="_blank" rel="noreferrer" aria-label={label} title={label} data-compact={brief}>
      <svg viewBox="0 0 16 16" aria-hidden>
        <path d={STAR} />
      </svg>
      {!brief && <span>{label}</span>}
      {count !== null && count > 0 && <b>{compact.format(count)}</b>}
    </a>
  )
}
