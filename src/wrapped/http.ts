export type Fetcher = typeof fetch

export type Failure = Error & { status: number; waitMs?: number }

export type RetryOptions = {
  retries: number
  budgetMs: number
  backoffMs: number
  sleep: (ms: number) => Promise<void>
  now: () => number
  deadline: number
}

export const REQUEST_TIMEOUT_MS = 30_000

const TRANSIENT = new Set([502, 503, 504])
const LIMITED = new Set([403, 429])

export const timedFetch = (url: string, init: RequestInit, fetcher: Fetcher = fetch, timeoutMs = REQUEST_TIMEOUT_MS) =>
  fetcher(url, { ...init, signal: AbortSignal.timeout(timeoutMs) })

export const failure = (message: string, status: number, waitMs?: number): Failure =>
  Object.assign(new Error(message), waitMs === undefined ? { status } : { status, waitMs })

export const waitFrom = (headers: Headers, now: number): number | undefined => {
  const after = Number(headers.get('retry-after'))
  if (headers.get('retry-after') && Number.isFinite(after)) return Math.max(0, after * 1000)
  const reset = Number(headers.get('x-ratelimit-reset'))
  if (headers.get('x-ratelimit-remaining') === '0' && Number.isFinite(reset) && reset > 0) return Math.max(0, reset * 1000 - now)
  return undefined
}

const isTransient = (error: unknown): error is Failure => {
  if (!(error instanceof Error)) return false
  const { status, waitMs } = error as Partial<Failure>
  if (status === undefined) return false
  return status === 0 || TRANSIENT.has(status) || (LIMITED.has(status) && waitMs !== undefined)
}

const DEFAULTS: RetryOptions = {
  retries: 2,
  budgetMs: 60_000,
  backoffMs: 500,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: Date.now,
  deadline: Number.POSITIVE_INFINITY,
}

export const retrying = async <R>(attempt: () => Promise<R>, options: Partial<RetryOptions> = {}): Promise<R> => {
  const { retries, budgetMs, backoffMs, sleep, now, deadline } = { ...DEFAULTS, ...options }
  const started = now()
  for (let tried = 0; ; tried++) {
    try {
      return await attempt()
    } catch (error) {
      if (!isTransient(error) || tried >= retries) throw error
      const wait = error.waitMs ?? backoffMs * 2 ** tried
      if (now() - started + wait > budgetMs || now() + wait > deadline) throw error
      await sleep(wait)
    }
  }
}
