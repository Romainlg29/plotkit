import type { Scale } from './scale.js'
import type { Ticks } from './ticks.js'
import { chooseInterval, createTimeDescription, createTimeFormat, listTimes } from './timeTicks.js'
import { DAY, readClock, type TimeZoneName, type WallClock } from './WallClock.js'

/** The options of a business time scale. */
export interface BusinessTimeOptions {
  /** Whose clock and calendar: the days, hours and holidays are read on it. Default: `'local'`. Use `'utc'` for rows dated `2026-12-23`. */
  timeZone?: TimeZoneName
  /** The days of the week that show, from 0 for Sunday to 6 for Saturday. Default: Monday to Friday. */
  days?: readonly number[]
  /** From which hour to which, as fractions of an hour: `[9.5, 16]` is 9:30 to 16:00. Default: the whole day. */
  hours?: readonly [open: number, close: number]
  /** Dates to leave out as well, written `'2026-12-25'`. */
  holidays?: readonly string[]
}

const HOUR = DAY / 24
const DAYS_PER_WEEK = 7
/** 1 January 1970, the day 0, was a Thursday. */
const FIRST_WEEKDAY = 4
/** Days whose hours are remembered. */
const MOST_DAYS = 4096
/** Ticks closer than this many times the step are left out: two would write over each other. */
const SMALLEST_GAP = 0.6

const readHoliday = (date: string): number => {
  const time = Date.parse(`${date}T00:00:00Z`)

  if (!Number.isFinite(time)) throw new Error(`createBusinessTimeScale: "${date}" is no date. Write holidays as '2026-12-25'.`)

  return time / DAY
}

/** How many of the numbers, in ascending order, are below a value. @hot */
const countBelow = (numbers: readonly number[], value: number): number => {
  let low = 0
  let high = numbers.length

  while (low < high) {
    const middle = (low + high) >>> 1

    if (numbers[middle]! < value) low = middle + 1
    else high = middle
  }

  return low
}

/** When a day opens and closes, and how many days are open before it. */
interface BusinessDay {
  readonly rank: number
  readonly opensAt: number
  readonly closesAt: number
  readonly isOpen: boolean
}

/**
 * Which times show, and where: open days one after the other, each as long as its hours. Days are numbered from 1 January 1970.
 *
 * @internal
 */
class BusinessCalendar {
  readonly clock: WallClock
  /** How long an open day is on the scale, in milliseconds. */
  readonly dayLength: number
  protected readonly opening: number
  protected readonly closing: number
  /** For each day of the week, whether it is open and how many are before it in the week. */
  protected readonly isOpenWeekday: readonly boolean[]
  protected readonly openBefore: readonly number[]
  protected readonly openWeekdays: readonly number[]
  /** Those on a day that would be open, in ascending order. */
  protected readonly holidays: readonly number[]
  protected readonly known = new Map<number, BusinessDay>()
  protected lastNumber = Number.NaN
  protected last: BusinessDay | null = null

  constructor({ timeZone = 'local', days = [1, 2, 3, 4, 5], hours = [0, 24], holidays = [] }: BusinessTimeOptions) {
    const [open, close] = hours

    if (!(open >= 0) || !(close <= 24) || !(open < close)) {
      throw new Error(`createBusinessTimeScale: hours must go from one to a later one between 0 and 24, not ${open} to ${close}.`)
    }

    if (days.length === 0 || days.some(day => !Number.isInteger(day) || day < 0 || day >= DAYS_PER_WEEK)) {
      throw new Error(`createBusinessTimeScale: days must hold at least one day, from 0 (Sunday) to 6 (Saturday), not [${days.join(', ')}].`)
    }

    this.clock = readClock(timeZone)
    this.opening = open * HOUR
    this.closing = close * HOUR
    this.dayLength = this.closing - this.opening
    this.isOpenWeekday = Array.from({ length: DAYS_PER_WEEK }, (_value, weekday) => days.includes(weekday))
    this.openWeekdays = [...new Set(days)].toSorted((first, second) => first - second)
    this.openBefore = this.isOpenWeekday.map((_isOpen, weekday) => this.openWeekdays.filter(day => day < weekday).length)
    this.holidays = [...new Set(holidays.map(date => readHoliday(date)))]
      .filter(day => this.isOpenWeekday[weekdayOf(day)]!)
      .toSorted((first, second) => first - second)
  }

  /** The day a time is on. @hot */
  findDay(time: number): BusinessDay {
    const number = Math.floor(this.clock.toWall(time) / DAY)

    return number === this.lastNumber ? this.last! : this.readDay(number)
  }

  readDay(number: number): BusinessDay {
    let day = this.known.get(number)

    if (day === undefined) {
      if (this.known.size >= MOST_DAYS) this.known.clear()

      day = this.createDay(number)
      this.known.set(number, day)
    }

    this.lastNumber = number
    this.last = day

    return day
  }

  /** The open day with so many before it. */
  findRank(rank: number): BusinessDay {
    let skipped = 0

    for (;;) {
      const number = this.findOpenWeekday(rank + skipped)
      const holidays = countBelow(this.holidays, number + 1)

      if (holidays === skipped) return this.readDay(number)

      skipped = holidays
    }
  }

  protected createDay(number: number): BusinessDay {
    const weekday = weekdayOf(number)
    const midnight = number * DAY
    const holidaysBefore = countBelow(this.holidays, number)

    return {
      rank: Math.floor((number + FIRST_WEEKDAY) / DAYS_PER_WEEK) * this.openWeekdays.length + this.openBefore[weekday]! - holidaysBefore,
      opensAt: this.clock.fromWall(midnight + this.opening),
      closesAt: this.clock.fromWall(midnight + this.closing),
      isOpen: this.isOpenWeekday[weekday]! && this.holidays[holidaysBefore] !== number,
    }
  }

  /** The same without holidays. */
  protected findOpenWeekday(rank: number): number {
    const { openWeekdays } = this
    const week = Math.floor(rank / openWeekdays.length)

    return week * DAYS_PER_WEEK + openWeekdays[rank - week * openWeekdays.length]! - FIRST_WEEKDAY
  }
}

/** @hot */
const weekdayOf = (day: number): number => (((day + FIRST_WEEKDAY) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK

/**
 * A time scale without the hours nobody works: weekends, nights and holidays take no room, so prices of a week follow each
 * other. Times are milliseconds since 1970, as on `createTimeScale`; one that is left out stands where the next open day starts.
 *
 * @example
 * ```ts
 * import { AxisView, createBusinessTimeScale } from '@plotkit/core'
 * const session = createBusinessTimeScale({ timeZone: 'America/New_York', hours: [9.5, 16], holidays: ['2026-12-25'] })
 * const time = new AxisView({ scale: session })
 * ```
 */
export const createBusinessTimeScale = (options: BusinessTimeOptions = {}): Scale => {
  const calendar = new BusinessCalendar(options)
  const { clock, dayLength } = calendar

  /** @hot */
  const forward = (time: number): number => {
    if (!Number.isFinite(time)) return Number.NaN

    const { rank, isOpen, opensAt, closesAt } = calendar.findDay(time)

    if (!isOpen || time <= opensAt) return rank * dayLength

    // By how much of the day is over: one on which the clock changes is an hour longer or shorter
    return (rank + Math.min(1, (time - opensAt) / (closesAt - opensAt))) * dayLength
  }

  const inverse = (position: number): number => {
    const rank = Math.floor(position / dayLength)

    if (!Number.isFinite(rank)) return Number.NaN

    const { opensAt, closesAt } = calendar.findRank(rank)

    return opensAt + (position / dayLength - rank) * (closesAt - opensAt)
  }

  /** The name of each day where it opens, and round hours between. */
  const listHours = (low: number, high: number, step: number): Ticks => {
    const interval = chooseInterval(step)
    const gap = interval.milliseconds * SMALLEST_GAP
    const values: number[] = []

    for (let rank = Math.floor(forward(low) / dayLength); rank * dayLength <= forward(high); rank++) {
      const { opensAt, closesAt } = calendar.findRank(rank)

      if (opensAt >= low && opensAt <= high) values.push(opensAt)

      for (const time of listTimes(Math.max(low, opensAt + gap), Math.min(high, closesAt - gap), interval, clock)) values.push(time)
    }

    return { values, format: createTimeFormat(interval, clock.timeZone, time => time === calendar.findDay(time).opensAt) }
  }

  /** Round days, weeks and months, each moved to the next open day when it is left out. */
  const listDays = (low: number, high: number, step: number): Ticks => {
    const [from, to] = [forward(low), forward(high)]
    // A step also spans the days left out
    const interval = chooseInterval(Math.max(DAY, (step * (high - low)) / (to - from)))
    const values: number[] = []
    let previous = Number.NEGATIVE_INFINITY

    // From a week earlier: a month may start on a day left out, and its first open one be in view
    for (const time of listTimes(low - DAYS_PER_WEEK * DAY, high, interval, clock)) {
      const position = forward(time)

      if (position < from || position > to || position - previous < step * SMALLEST_GAP) continue

      values.push(inverse(position))
      previous = position
    }

    return { values, format: createTimeFormat(interval, clock.timeZone) }
  }

  const listTicks = (start: number, end: number, count: number): Ticks => {
    const low = Math.min(start, end)
    const high = Math.max(start, end)
    const step = (forward(high) - forward(low)) / Math.max(1, count)

    if (!(step > 0) || !Number.isFinite(step)) return { values: [], format: String }

    return step < dayLength * SMALLEST_GAP ? listHours(low, high, step) : listDays(low, high, step)
  }

  return {
    name: `business-time-${clock.timeZone}`,
    forward,
    inverse,
    ticks: listTicks,
    describe: createTimeDescription(clock.timeZone),
    /** @hot */
    offset: (time, distance) => forward(time) + distance,
  }
}
