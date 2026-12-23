import type { Ticks } from './ticks.js'
import { linearTicks } from './ticks.js'
import { DAY, readClock, type TimeZoneName, type WallClock } from './WallClock.js'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE

type Unit = 'millisecond' | 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year'

/** The step between two ticks. @internal */
export interface Interval {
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
  ['millisecond', { hourCycle: 'h23', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 }],
  ['second', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' }],
  ['minute', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }],
  ['hour', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }],
  ['day', { month: 'short', day: 'numeric' }],
  ['month', { month: 'short', year: 'numeric' }],
  ['year', { year: 'numeric' }],
])

/** For one time on its own: a date, and what of the clock is not zero. */
const DATE: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }
const DATE_AND_MINUTE: Intl.DateTimeFormatOptions = { ...DATE, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }
const DATE_AND_SECOND: Intl.DateTimeFormatOptions = { ...DATE_AND_MINUTE, second: '2-digit' }

const formatters = new Map<string, Intl.DateTimeFormat>()

/** Making a formatter takes far longer than using it. */
const readFormatter = (unit: Unit, timeZone: TimeZoneName): Intl.DateTimeFormat => {
  const key = `${unit}-${timeZone}`
  let formatter = formatters.get(key)

  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(undefined, {
      ...FORMATS.get(unit),
      ...(timeZone === 'local' ? {} : { timeZone: timeZone === 'utc' ? 'UTC' : timeZone }),
    })
    formatters.set(key, formatter)
  }

  return formatter
}

/**
 * The round interval closest to a step in milliseconds.
 *
 * @internal
 */
export const chooseInterval = (step: number): Interval => {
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
 * The times of an interval between two times, on a clock.
 *
 * @internal
 */
export const listTimes = (low: number, high: number, interval: Interval, clock: WallClock): number[] => {
  const { unit, milliseconds } = interval
  const offset = clock.offsetAt(low)
  const times: number[] = []

  // Up to an hour, steps go on through a clock change: it moves the clock by whole steps
  if (milliseconds <= HOUR) {
    for (let wall = Math.ceil((low + offset) / milliseconds) * milliseconds; wall - offset <= high; wall += milliseconds) times.push(wall - offset)

    return times
  }

  const wallLow = low + Math.min(offset, clock.offsetAt(high))
  const wallHigh = high + Math.max(offset, clock.offsetAt(high))
  let walls: number[] = []

  if (unit === 'month' || unit === 'year') walls = listCalendarTimes(wallLow, wallHigh, interval)
  else for (let wall = Math.ceil(wallLow / milliseconds) * milliseconds; wall <= wallHigh; wall += milliseconds) walls.push(wall)

  for (const wall of walls) {
    const time = clock.fromWall(wall)

    if (time >= low && time <= high && time !== times.at(-1)) times.push(time)
  }

  return times
}

/**
 * Writes the times of an interval, and midnight as its day among hours.
 *
 * @internal
 */
export const createTimeFormat = ({ unit }: Interval, timeZone: TimeZoneName, isDayStart?: (time: number) => boolean): ((time: number) => string) => {
  const formatter = readFormatter(unit, timeZone)

  if (unit !== 'minute' && unit !== 'hour') return time => formatter.format(time)

  const dayFormatter = readFormatter('day', timeZone)
  const clock = readClock(timeZone)
  const startsDay = isDayStart ?? ((time: number) => clock.toWall(time) % DAY === 0)

  return time => (startsDay(time) ? dayFormatter : formatter).format(time)
}

/**
 * Writes one time in full.
 *
 * @internal
 */
export const createTimeDescription = (timeZone: TimeZoneName): ((time: number) => string) => {
  const zone = timeZone === 'local' ? {} : { timeZone: timeZone === 'utc' ? 'UTC' : timeZone }
  const described = new Map<Intl.DateTimeFormatOptions, Intl.DateTimeFormat>()
  const write = (time: number, options: Intl.DateTimeFormatOptions): string => {
    const formatter = described.get(options) ?? new Intl.DateTimeFormat(undefined, { ...options, ...zone })

    described.set(options, formatter)

    return formatter.format(time)
  }

  return time => {
    if (!Number.isFinite(time)) return ''

    const wall = readClock(timeZone).toWall(time)

    if (wall % DAY === 0) return write(time, DATE)

    return write(time, wall % MINUTE === 0 ? DATE_AND_MINUTE : DATE_AND_SECOND)
  }
}

/**
 * Round clock and calendar times (15 minutes, 6 hours, 1 month) between two times in milliseconds since 1970, on the clock of a
 * time zone.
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

  return { values: listTimes(low, high, interval, readClock(timeZone)), format: createTimeFormat(interval, timeZone) }
}
