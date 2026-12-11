import { neon } from '@neondatabase/serverless'
import { YEAR } from '../src/project.js'
import type { Wrapped } from '../src/wrapped/types.js'

const FRESH_MS = 3_600_000

const database = () => {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  return neon(url)
}

export const readStory = async (login: string): Promise<Wrapped | null> => {
  const rows = await database()`select data from stories where login = ${login.toLowerCase()} and year = ${YEAR}`
  return (rows[0]?.data as Wrapped | undefined) ?? null
}

export const isFresh = async (login: string): Promise<boolean> => {
  const rows = await database()`select updated_at from stories where login = ${login.toLowerCase()} and year = ${YEAR}`
  const updated = rows[0]?.updated_at as string | Date | undefined
  return updated !== undefined && Date.now() - new Date(updated).getTime() < FRESH_MS
}

export const saveStory = async (wrapped: Wrapped): Promise<void> => {
  await database()`
    insert into stories (login, year, data)
    values (${wrapped.user.login.toLowerCase()}, ${YEAR}, ${JSON.stringify(wrapped)}::jsonb)
    on conflict (login, year) do update set data = excluded.data, updated_at = now()
  `
}

export const deleteStory = async (login: string): Promise<void> => {
  await database()`delete from stories where login = ${login.toLowerCase()} and year = ${YEAR}`
}
