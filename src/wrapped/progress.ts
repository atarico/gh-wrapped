export const STAGES = ['profile', 'stars', 'external', 'achievements', 'commits', 'offsets', 'saving'] as const

export type Stage = (typeof STAGES)[number]

export type Step = { done: number; total: number }

export type Progress = Record<Stage, Step>

export type StoryEvent = { type: 'stage'; stage: Stage; done: number; total: number } | { type: 'ready'; login: string } | { type: 'failed' }

const NOT_STARTED = -1

const WEIGHTS: Record<Stage, number> = { profile: 0.12, stars: 0.04, external: 0.04, achievements: 0.04, commits: 0.6, offsets: 0.11, saving: 0.05 }

export const emptyProgress = (): Progress => Object.fromEntries(STAGES.map((stage) => [stage, { done: 0, total: NOT_STARTED }])) as Progress

export const advance = (progress: Progress, event: StoryEvent): Progress =>
  event.type === 'stage' ? { ...progress, [event.stage]: { done: event.done, total: event.total } } : progress

export const started = ({ total }: Step) => total >= 0

export const finished = ({ done, total }: Step) => total >= 0 && done >= total

export const complete = (progress: Progress): Progress =>
  Object.fromEntries(STAGES.map((stage) => [stage, progress[stage].total > 0 ? { done: progress[stage].total, total: progress[stage].total } : { done: 0, total: 0 }])) as Progress

export const fraction = (progress: Progress): number =>
  STAGES.reduce((sum, stage) => {
    const { done, total } = progress[stage]
    return sum + WEIGHTS[stage] * (total > 0 ? Math.min(1, done / total) : total === 0 ? 1 : 0)
  }, 0)
