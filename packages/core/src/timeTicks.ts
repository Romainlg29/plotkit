import type { Ticks } from './ticks.js'
import { linearTicks } from './ticks.js'

/** Which clock a time axis shows: the reader's, or UTC. */
export type TimeZoneName = 'local' | 'utc'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

type Unit = 'millisecond' | 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year'

interface Interval {
  readonly unit: Unit
  readonly step: number
  readonly milliseconds: number
}

const createIntervals = (unit: Unit, unitMilliseconds: number, steps: readonly number[]): Interval[] =>
  steps.map(step => ({ unit, step, milliseconds: step * unitMilliseconds }))

const INTERVALS: readonly Interval[] = [
  ...createIntervals('millisecond', 1, [1, 2, 5, 10, 20, 50, 100, 200, 500]),
  ...createIntervals('second', SECOND, [1, 2, 5, 10, 15, 30]),
  ...createIntervals('minute', MINUTE, [1, 2, 5, 10, 15, 30]),
  ...createIntervals('hour', HOUR, [1, 2, 3, 6, 12]),
  ...createIntervals('day', DAY, [1, 2, 7, 14]),
  ...createIntervals('month', 30.4375 * DAY, [1, 3, 6]),
]

const FORMATS = new Map<Unit, Intl.DateTimeFormatOptions>([
  ['millisecond', { hour12: false, minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 }],
  ['second', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }],
  ['minute', { hour12: false, hour: '2-digit', minute: '2-digit' }],
  ['hour', { hour12: false, hour: '2-digit', minute: '2-digit' }],
  ['day', { month: 'short', day: 'numeric' }],
  ['month', { month: 'short', year: 'numeric' }],
  ['year', { year: 'numeric' }],
])

const formatters = new Map<string, Intl.DateTimeFormat>()

/** Making a formatter takes far longer than using it. */
const readFormatter = (unit: Unit, timeZone: TimeZoneName): Intl.DateTimeFormat => {
  const key = `${unit}-${timeZone}`
  let formatter = formatters.get(key)

  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(undefined, { ...FORMATS.get(unit), ...(timeZone === 'utc' ? { timeZone: 'UTC' } : {}) })
    formatters.set(key, formatter)
  }

  return formatter
}

const chooseInterval = (step: number): Interval => {
  // The first one longer than the step asked for, or the one before when that is closer as a ratio
  const index = INTERVALS.findIndex(interval => interval.milliseconds >= step)

  if (index === -1) {
    const years = linearTicks(0, (step / DAY / 365.25) * 5, 5).values[1] ?? 1

    return { unit: 'year', step: Math.max(1, Math.round(years)), milliseconds: step }
  }

  const longer = INTERVALS[index]!
  const shorter = INTERVALS[index - 1] ?? longer

  return step / shorter.milliseconds < longer.milliseconds / step ? shorter : longer
}

/** Local wall-clock time as if it were UTC, so that both zones share the same calendar arithmetic. */
const toWallClock = (time: number, timeZone: TimeZoneName): number => (timeZone === 'utc' ? time : time - new Date(time).getTimezoneOffset() * MINUTE)

const fromWallClock = (wallClock: number, timeZone: TimeZoneName): number => {
  if (timeZone === 'utc') return wallClock

  // The offset at the time itself, not at the wall clock read as UTC: they differ for a few hours around a clock change
  const guess = wallClock + new Date(wallClock).getTimezoneOffset() * MINUTE

  return wallClock + new Date(guess).getTimezoneOffset() * MINUTE
}

const listCalendarTimes = (low: number, high: number, interval: Interval): number[] => {
  const monthsPerStep = interval.unit === 'year' ? interval.step * 12 : interval.step
  const first = new Date(low)
  let month = Math.floor((first.getUTCFullYear() * 12 + first.getUTCMonth()) / monthsPerStep) * monthsPerStep
  const times: number[] = []

  for (;;) {
    const time = Date.UTC(Math.floor(month / 12), month % 12, 1)

    if (time > high || times.length > 1000) return times

    if (time >= low) times.push(time)

    month += monthsPerStep
  }
}

/**
 * Round clock and calendar times (15 minutes, 6 hours, 1 month) between two times in milliseconds since 1970.
 *
 * @example
 * ```ts
 * import { timeTicks } from '@plotkit/core'
 * const { values } = timeTicks(Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2), 4, 'utc') // every 6 hours
 * ```
 */
export const timeTicks = (start: number, end: number, count: number, timeZone: TimeZoneName = 'local'): Ticks => {
  const low = Math.min(start, end)
  const high = Math.max(start, end)
  const step = (high - low) / Math.max(1, count)

  // A double holds a date to about a quarter of a microsecond
  if (!(step > 0) || !Number.isFinite(step)) return { values: [], format: String }

  const interval = chooseInterval(step)
  const wallLow = toWallClock(low, timeZone)
  const wallHigh = toWallClock(high, timeZone)
  let wallTimes: number[] = []

  if (interval.unit === 'month' || interval.unit === 'year') wallTimes = listCalendarTimes(wallLow, wallHigh, interval)
  else {
    for (let time = Math.ceil(wallLow / interval.milliseconds) * interval.milliseconds; time <= wallHigh; time += interval.milliseconds) wallTimes.push(time)
  }

  const formatter = readFormatter(interval.unit, timeZone)
  const dayFormatter = readFormatter('day', timeZone)
  const showsMidnightAsDay = interval.unit === 'minute' || interval.unit === 'hour'

  return {
    values: wallTimes.map(time => fromWallClock(time, timeZone)),
    format: value => (showsMidnightAsDay && toWallClock(value, timeZone) % DAY === 0 ? dayFormatter : formatter).format(value),
  }
}
