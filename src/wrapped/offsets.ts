import type { Commit, OffsetSample } from './types.js'

const DATE_LINE = /^Date: .*? ([+-])(\d{2})(\d{2})\s*$/m
const WEB_MADE = /^Merge (pull request|branch)/

export const offsetFromHead = (head: string, at: number): OffsetSample | null => {
  const match = DATE_LINE.exec(head)
  if (!match) return null
  const minutes = Number(match[2]) * 60 + Number(match[3])
  return { at, offset: match[1] === '-' ? -minutes : minutes }
}

export const authoredByHand = (commits: Commit[]): Commit[] =>
  commits.filter((commit) => !WEB_MADE.test(commit.message)).sort((a, b) => a.at - b.at)

export const spread = <T>(items: T[], count: number): T[] => {
  if (items.length <= count) return items
  const step = (items.length - 1) / (count - 1)
  return Array.from({ length: count }, (_, index) => items[Math.round(index * step)] as T)
}

export const withoutStrays = (samples: OffsetSample[]): OffsetSample[] =>
  samples.filter((sample, index) => {
    const before = samples[index - 1]?.offset
    const after = samples[index + 1]?.offset
    return !(sample.offset === 0 && before !== undefined && before === after && before !== 0)
  })

export const offsetAt = (samples: OffsetSample[], at: number): number => {
  let nearest = samples[0]
  if (!nearest) return 0
  for (const sample of samples) {
    if (Math.abs(sample.at - at) < Math.abs(nearest.at - at)) nearest = sample
  }
  return nearest.offset
}
