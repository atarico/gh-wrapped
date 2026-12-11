import { fetchAchievements } from './achievements.js'
import { fetchCommits, fetchExternal, fetchProfile, fetchStars, resilientGraph, type Graph } from './github.js'
import { buildWrapped } from './insights.js'
import { sampleOffsets } from './patches.js'
import { pooled } from './pool.js'
import type { Stage } from './progress.js'
import type { Wrapped } from './types.js'

const HALF_DAY = 12 * 3_600_000
const OFFSET_SAMPLES = 40
const PARALLEL_REPOS = 6

export type Generated = { wrapped: Wrapped; commits: number; repos: number; samples: number }

export type OnStage = (stage: Stage, done: number, total: number) => void

export type Sources = {
  graph: (token: string) => Graph
  profile: (graph: Graph, login: string, year: number, now: () => Date) => ReturnType<typeof fetchProfile>
  stars: typeof fetchStars
  external: typeof fetchExternal
  commits: typeof fetchCommits
  achievements: (login: string) => ReturnType<typeof fetchAchievements>
  offsets: typeof sampleOffsets
  now: () => Date
}

const RETRY_WINDOW_MS = 200_000

export const realSources: Sources = {
  graph: (token) => resilientGraph(token, fetch, { deadline: Date.now() + RETRY_WINDOW_MS }),
  profile: fetchProfile,
  stars: fetchStars,
  external: fetchExternal,
  commits: fetchCommits,
  achievements: (login) => fetchAchievements(login),
  offsets: (commits, count) => sampleOffsets(commits, count),
  now: () => new Date(),
}

const noStage: OnStage = () => {}

export const generateWrapped = async (
  token: string,
  login: string,
  year: number,
  onStage: OnStage = noStage,
  sources: Sources = realSources,
): Promise<Generated> => {
  const window = {
    since: new Date(Date.UTC(year, 0, 1) - HALF_DAY).toISOString(),
    until: new Date(Date.UTC(year + 1, 0, 1) + HALF_DAY).toISOString(),
  }
  const graph = sources.graph(token)
  const tracked = <T>(stage: Stage, promise: Promise<T>): Promise<T> => {
    onStage(stage, 0, 1)
    return promise.then((value) => {
      onStage(stage, 1, 1)
      return value
    })
  }
  const [profile, stars, external, achievements] = await Promise.all([
    tracked('profile', sources.profile(graph, login, year, sources.now)),
    tracked('stars', sources.stars(graph, login, year)),
    tracked('external', sources.external(graph, login, year)),
    tracked('achievements', sources.achievements(login).catch(() => [])),
  ])
  const total = profile.repos.length
  let completed = 0
  onStage('commits', 0, total)
  const histories = await pooled(profile.repos, PARALLEL_REPOS, (repo) =>
    sources.commits(graph, repo.name, profile.id, window)
      .catch(() => [])
      .then((history) => {
        onStage('commits', ++completed, total)
        return history
      }),
  )
  const commits = histories.flat()
  const samples = await tracked('offsets', sources.offsets(commits, OFFSET_SAMPLES).catch(() => []))
  const wrapped = buildWrapped({ year, profile, stars, external, achievements, commits, samples, now: sources.now })
  return { wrapped, commits: commits.length, repos: profile.repos.length, samples: samples.length }
}

export const viewerLogin = async (token: string): Promise<string> => {
  const { viewer } = await resilientGraph(token)<{ viewer: { login: string } }>('query { viewer { login } }', {})
  return viewer.login
}
