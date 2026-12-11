import { failure, retrying, timedFetch, waitFrom, type Fetcher, type RetryOptions } from './http.js'
import type { Commit, External, OrgActivity, Profile, Stars } from './types.js'

const ENDPOINT = 'https://api.github.com/graphql'
const PAGE = 100
const HISTORY_PAGES = 30

export type Graph = <T>(query: string, variables: Record<string, unknown>) => Promise<T>

const BY_OWNER = `
  contributions { totalCount }
  repository { isPrivate owner { __typename login avatarUrl(size: 160) } }
`

const PROFILE = `
  query ($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      id
      login
      name
      avatarUrl(size: 400)
      contributionsCollection(from: $from, to: $to) {
        totalPullRequestContributions
        totalPullRequestReviewContributions
        totalIssueContributions
        totalRepositoryContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
        pullRequestContributionsByRepository(maxRepositories: 100) { ${BY_OWNER} }
        issueContributionsByRepository(maxRepositories: 100) { ${BY_OWNER} }
        pullRequestReviewContributionsByRepository(maxRepositories: 100) { ${BY_OWNER} }
        commitContributionsByRepository(maxRepositories: 100) {
          contributions { totalCount }
          repository {
            nameWithOwner
            isPrivate
            createdAt
            owner { __typename login avatarUrl(size: 160) }
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges { size node { name } }
            }
          }
        }
      }
    }
  }
`

const HISTORY = `
  query ($owner: String!, $name: String!, $author: ID!, $since: GitTimestamp!, $until: GitTimestamp!, $after: String) {
    repository(owner: $owner, name: $name) {
      defaultBranchRef {
        target {
          ... on Commit {
            history(first: ${PAGE}, after: $after, since: $since, until: $until, author: { id: $author }) {
              pageInfo { hasNextPage endCursor }
              nodes { oid messageHeadline authoredDate additions deletions }
            }
          }
        }
      }
    }
  }
`

const STARS = `
  query ($login: String!) {
    user(login: $login) {
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: STARGAZERS, direction: DESC }) {
        nodes {
          nameWithOwner
          stargazerCount
          stargazers(first: 100, orderBy: { field: STARRED_AT, direction: DESC }) { edges { starredAt } }
        }
      }
    }
  }
`

const MERGED = `
  query ($search: String!, $after: String) {
    search(query: $search, type: ISSUE, first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes {
        ... on PullRequest {
          authorAssociation
          repository { nameWithOwner stargazerCount owner { avatarUrl(size: 400) } }
        }
      }
    }
  }
`

const OUTSIDER = new Set(['CONTRIBUTOR', 'FIRST_TIME_CONTRIBUTOR', 'FIRST_TIMER', 'NONE'])
const MERGED_PAGES = 5

type MergedData = {
  search: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
    nodes: {
      authorAssociation?: string
      repository?: { nameWithOwner: string; stargazerCount: number; owner: { avatarUrl: string } }
    }[]
  }
}

type StarsData = {
  user: {
    repositories: {
      nodes: { nameWithOwner: string; stargazerCount: number; stargazers: { edges: { starredAt: string }[] } }[]
    }
  } | null
}

type Owned = {
  contributions: { totalCount: number }
  repository: { isPrivate: boolean; owner: { __typename: string; login: string; avatarUrl: string } }
}

type ProfileData = {
  user: {
    id: string
    login: string
    name: string | null
    avatarUrl: string
    contributionsCollection: {
      totalPullRequestContributions: number
      totalPullRequestReviewContributions: number
      totalIssueContributions: number
      totalRepositoryContributions: number
      restrictedContributionsCount: number
      contributionCalendar: {
        totalContributions: number
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[]
      }
      pullRequestContributionsByRepository: Owned[]
      issueContributionsByRepository: Owned[]
      pullRequestReviewContributionsByRepository: Owned[]
      commitContributionsByRepository: {
        contributions: { totalCount: number }
        repository: {
          nameWithOwner: string
          isPrivate: boolean
          createdAt: string
          owner: Owned['repository']['owner']
          languages: { edges: { size: number; node: { name: string } }[] } | null
        }
      }[]
    }
  } | null
}

type HistoryData = {
  repository: {
    defaultBranchRef: {
      target: {
        history?: {
          pageInfo: { hasNextPage: boolean; endCursor: string | null }
          nodes: {
            oid: string
            messageHeadline: string
            authoredDate: string
            additions: number
            deletions: number
          }[]
        }
      }
    } | null
  } | null
}

export type Window = { since: string; until: string }

type Payload<T> = { data?: T; errors?: { message: string }[]; message?: string }

const reason = (payload: Payload<unknown> | null) =>
  payload?.errors?.map((error) => error.message).join('; ') || payload?.message || undefined

export const createGraph =
  (token: string, fetcher: Fetcher = fetch, now: () => number = Date.now): Graph =>
  async <T>(query: string, variables: Record<string, unknown>) => {
    const response = await timedFetch(
      ENDPOINT,
      {
        method: 'POST',
        headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'gitwrapped' },
        body: JSON.stringify({ query, variables }),
      },
      fetcher,
    ).catch((error: unknown) => {
      throw failure(error instanceof Error ? error.message : 'GitHub request failed', 0)
    })
    if (!response.ok) {
      const detail = reason(await response.json().catch(() => null))
      throw failure(detail ? `GitHub ${response.status}: ${detail}` : `GitHub ${response.status}`, response.status, waitFrom(response.headers, now()))
    }
    const payload = (await response.json()) as Payload<T>
    if (!payload.data) throw failure(reason(payload) ?? `GitHub ${response.status}`, response.status)
    return payload.data
  }

export const withRetry =
  (graph: Graph, options: Partial<RetryOptions> = {}): Graph =>
  <T>(query: string, variables: Record<string, unknown>) =>
    retrying(() => graph<T>(query, variables), options)

export const resilientGraph = (token: string, fetcher: Fetcher = fetch): Graph => withRetry(createGraph(token, fetcher))

const rankOrgs = (entries: Owned[]): OrgActivity[] => {
  const orgs = new Map<string, OrgActivity>()
  for (const { contributions, repository } of entries) {
    const { owner } = repository
    if (repository.isPrivate || owner.__typename !== 'Organization') continue
    const known = orgs.get(owner.login) ?? { name: owner.login, avatarUrl: owner.avatarUrl, contributions: 0 }
    orgs.set(owner.login, { ...known, contributions: known.contributions + contributions.totalCount })
  }
  return [...orgs.values()].sort((a, b) => b.contributions - a.contributions)
}

export const fetchProfile = async (graph: Graph, login: string, year: number, now: () => Date = () => new Date()): Promise<Profile> => {
  const from = new Date(Date.UTC(year, 0, 1)).toISOString()
  const to = new Date(Date.UTC(year + 1, 0, 1) - 1000).toISOString()
  const today = now().toISOString().slice(0, 10)
  const { user } = await graph<ProfileData>(PROFILE, { login, from, to })
  if (!user) throw new Error(`No GitHub user named ${login}`)
  const activity = user.contributionsCollection
  return {
    id: user.id,
    login: user.login,
    name: user.name ?? user.login,
    avatarUrl: user.avatarUrl,
    pullRequests: activity.totalPullRequestContributions,
    reviews: activity.totalPullRequestReviewContributions,
    issues: activity.totalIssueContributions,
    newRepos: activity.totalRepositoryContributions,
    contributions: activity.contributionCalendar.totalContributions,
    privateContributions: activity.restrictedContributionsCount,
    days: activity.contributionCalendar.weeks
      .flatMap((week) => week.contributionDays)
      .filter((day) => day.date.startsWith(`${year}-`) && day.date <= today)
      .map((day) => day.contributionCount),
    orgs: rankOrgs([
      ...activity.commitContributionsByRepository,
      ...activity.pullRequestContributionsByRepository,
      ...activity.issueContributionsByRepository,
      ...activity.pullRequestReviewContributionsByRepository,
    ]),
    repos: activity.commitContributionsByRepository
      .filter((entry) => !entry.repository.isPrivate)
      .map((entry) => ({
        name: entry.repository.nameWithOwner,
        commits: entry.contributions.totalCount,
        createdAt: entry.repository.createdAt,
        languages: (entry.repository.languages?.edges ?? []).map((edge) => ({ name: edge.node.name, size: edge.size })),
      })),
  }
}

export const fetchStars = async (graph: Graph, login: string, year: number): Promise<Stars> => {
  const { user } = await graph<StarsData>(STARS, { login })
  const repos = user?.repositories.nodes ?? []
  const [first] = repos
  return {
    total: repos.reduce((sum, repo) => sum + repo.stargazerCount, 0),
    gained: repos.reduce(
      (sum, repo) => sum + repo.stargazers.edges.filter((edge) => edge.starredAt.startsWith(`${year}-`)).length,
      0,
    ),
    top: first && first.stargazerCount > 0 ? { name: first.nameWithOwner, stars: first.stargazerCount } : null,
  }
}

export const fetchExternal = async (graph: Graph, login: string, year: number): Promise<External> => {
  const search = `is:pr is:public is:merged author:${login} merged:${year}-01-01..${year}-12-31`
  const repos = new Map<string, NonNullable<External['top']>>()
  let after: string | null = null
  for (let page = 0; page < MERGED_PAGES; page++) {
    const data: MergedData = await graph<MergedData>(MERGED, { search, after })
    for (const { authorAssociation, repository } of data.search.nodes) {
      if (!repository || !authorAssociation || !OUTSIDER.has(authorAssociation)) continue
      const known = repos.get(repository.nameWithOwner)
      repos.set(repository.nameWithOwner, {
        name: repository.nameWithOwner,
        stars: repository.stargazerCount,
        avatarUrl: repository.owner.avatarUrl,
        pulls: (known?.pulls ?? 0) + 1,
      })
    }
    after = data.search.pageInfo.hasNextPage ? data.search.pageInfo.endCursor : null
    if (!after) break
  }
  const ranked = [...repos.values()].sort((a, b) => b.stars - a.stars)
  return {
    pulls: ranked.reduce((sum, repo) => sum + repo.pulls, 0),
    repos: ranked.length,
    top: ranked[0] ?? null,
  }
}

export const fetchCommits = async (graph: Graph, repo: string, author: string, window: Window): Promise<Commit[]> => {
  const [owner, name] = repo.split('/')
  const commits: Commit[] = []
  let after: string | null = null
  for (let page = 0; page < HISTORY_PAGES; page++) {
    const data: HistoryData = await graph<HistoryData>(HISTORY, { owner, name, author, after, ...window })
    const history = data.repository?.defaultBranchRef?.target.history
    if (!history) break
    for (const node of history.nodes) {
      commits.push({
        repo,
        sha: node.oid,
        message: node.messageHeadline,
        at: Date.parse(node.authoredDate),
        additions: node.additions,
        deletions: node.deletions,
      })
    }
    after = history.pageInfo.hasNextPage ? history.pageInfo.endCursor : null
    if (!after) break
  }
  return commits
}
