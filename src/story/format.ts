import type { Locale } from './locale'

const MINUTE = 60_000
const DAY_MS = 86_400_000
const TWELVE_HOUR_DIAL = ['12 AM', '6 AM', '12 PM', '6 PM']
const DAY_DIAL = ['0:00', '6:00', '12:00', '18:00']

const shifted = (at: number, offset: number) => new Date(at + offset * MINUTE)

const monthStart = (month: number) => new Date(Date.UTC(2024, month, 1))

export type Format = ReturnType<typeof createFormat>

export const createFormat = (locale: Locale, region: string) => {
  const dates = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(region, { timeZone: 'UTC', ...options })
  const day = dates({ month: 'long', day: 'numeric' })
  const time = dates({ hour: 'numeric', minute: '2-digit' })
  const month = dates({ month: 'long' })
  const short = dates({ month: 'short' })
  const narrow = dates({ month: 'narrow' })
  const names = new Intl.ListFormat(region, { type: 'conjunction' })
  const months = Array.from({ length: 12 }, (_, index) => monthStart(index))

  return {
    day: (at: number, offset: number) => day.format(shifted(at, offset)),
    time: (at: number, offset: number) => time.format(shifted(at, offset)),
    dayOfYear: (year: number, index: number) => day.format(new Date(Date.UTC(year, 0, 1) + index * DAY_MS)),
    month: (index: number) => month.format(monthStart(index)),
    monthsShort: months.map((date) => short.format(date)),
    monthsNarrow: months.map((date) => narrow.format(date)),
    hour: (hour: number) => (locale === 'en' ? `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? 'AM' : 'PM'}` : `${hour}:00`),
    dial: locale === 'en' ? TWELVE_HOUR_DIAL : DAY_DIAL,
    count: (value: number) => value.toLocaleString(region),
    percent: (value: number) => (value > 0 && value < 0.005 ? '<1%' : `${Math.round(value * 100)}%`),
    list: (items: string[]) => names.format(items),
  }
}

export const localHour = (at: number, offset: number) => shifted(at, offset).getUTCHours()

export const localDay = (at: number, offset: number, year: number) => Math.floor((shifted(at, offset).getTime() - Date.UTC(year, 0, 1)) / DAY_MS)

export const monthTotals = (year: number, days: number[]): number[] => {
  const totals = Array.from({ length: 12 }, () => 0)
  days.forEach((value, index) => {
    const month = new Date(Date.UTC(year, 0, 1) + index * DAY_MS).getUTCMonth()
    totals[month] = (totals[month] ?? 0) + value
  })
  return totals
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name

export const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
