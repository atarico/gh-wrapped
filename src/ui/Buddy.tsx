import { useCallback, useEffect, useRef, useState } from 'react'
import { Companion, type Cue } from '../mascot/companion'
import { bodyPaint, COLUMNS, FLAG, propPaint, ROWS, type Prop } from '../mascot/sprite'

const KEY = 'gh-wrapped:buddy'

export const buddyShown = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

const remember = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    return
  }
}

export const useBuddy = () => {
  const [on, setOn] = useState(buddyShown)
  const toggle = useCallback(() => {
    setOn((current) => {
      remember(!current)
      return !current
    })
  }, [])
  return { on, toggle }
}

export type BuddyCue = { id: string | number; act: Cue }

const SPARKS = [
  [8, -30, -1, 0],
  [22, 25, 1, 0.35],
  [36, -15, -0.5, 0.7],
  [50, 35, 0.5, 0.15],
  [64, -35, -1, 0.5],
  [78, 20, 1, 0.85],
  [30, 40, 0.5, 1.05],
  [58, -20, -0.5, 1.25],
] as const

function PropSprite({ prop, className }: { prop: Prop; className: string }) {
  const { paint, columns, rows } = propPaint(prop)
  return (
    <svg className={className} viewBox={`0 0 ${columns} ${rows}`} shapeRendering="crispEdges" style={{ width: `calc(var(--cell) * ${columns})`, height: `calc(var(--cell) * ${rows})` }}>
      {paint.map(({ fill, d }) => (
        <path key={d} fill={fill} d={d} />
      ))}
    </svg>
  )
}

export function Buddy({ cue, home, place }: { cue: BuddyCue; home: number; place: 'gate' | 'story' }) {
  const root = useRef<HTMLDivElement>(null)
  const companion = useRef<Companion | null>(null)

  useEffect(() => {
    const made = new Companion(root.current as HTMLDivElement, home)
    companion.current = made
    return () => {
      made.dispose()
      companion.current = null
    }
  }, [home])

  useEffect(() => {
    companion.current?.cue(cue.act)
  }, [cue.id, home])

  return (
    <div ref={root} className="buddy" data-place={place} aria-hidden>
      <span className="buddy-shadow" />
      <span className="buddy-sparks">
        {SPARKS.map(([at, turn, drift, delay]) => (
          <i
            key={at}
            style={{ '--at': `${at}%`, '--turn': `${turn}deg`, '--drift': drift, '--delay': `${delay}s` } as React.CSSProperties}
          />
        ))}
      </span>
      <span className="buddy-emote" />
      <span className="buddy-lens">
        <PropSprite prop="lens" className="buddy-prop" />
      </span>
      <span className="buddy-computer">
        <PropSprite prop="computerA" className="buddy-prop" />
        <PropSprite prop="computerB" className="buddy-prop buddy-type" />
      </span>
      <div className="buddy-body">
        <svg className="buddy-flag" viewBox={`0 0 ${FLAG.columns} ${FLAG.rows}`} shapeRendering="crispEdges" />
        <svg className="buddy-sprite" viewBox={`0 0 ${COLUMNS} ${ROWS}`} shapeRendering="crispEdges" />
      </div>
    </div>
  )
}

const ICON = bodyPaint('neutral', 'stand')

export function BuddyToggle({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="mascot" aria-label={label} aria-pressed={on} title={label} onClick={onToggle}>
      <svg viewBox={`0 0 ${COLUMNS} ${ROWS}`} shapeRendering="crispEdges" aria-hidden>
        {ICON.map(({ fill, d }) => (
          <path key={d} fill={fill} d={d} />
        ))}
      </svg>
    </button>
  )
}
