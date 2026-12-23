/** A clock to show times on: the reader's own, UTC, or a place's by its IANA name, such as `'Europe/Paris'`. */
export type TimeZoneName = 'local' | 'utc' | (string & Record<never, never>)

const MINUTE = 60_000

/**
 * A day, in milliseconds.
 *
 * @internal
 */
export const DAY = 24 * 60 * MINUTE

/** Days remembered, about ten years: past them it starts over. */
const MOST_DAYS = 4096

/** How far the clock is from UTC over a day of UTC: it changes once at most. */
interface DayOffsets {
  readonly before: number
  readonly after: number
  readonly changesAt: number
}

const PARTS: Intl.DateTimeFormatOptions = {
  hourCycle: 'h23',
  era: 'short',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
}

const createPartsFormatter = (timeZone: string): Intl.DateTimeFormat => {
  try {
    return new Intl.DateTimeFormat('en-US', { ...PARTS, timeZone })
  } catch {
    throw new Error(`"${timeZone}" is no time zone this browser knows. Use 'local', 'utc' or an IANA name such as 'Europe/Paris'.`)
  }
}

const readZoneOffset = (formatter: Intl.DateTimeFormat, time: number): number => {
  const parts = new Map(formatter.formatToParts(time).map(({ type, value }) => [type, value]))
  const read = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.get(type))
  const year = parts.get('era')?.startsWith('B') === true ? 1 - read('year') : read('year')
  // `Date.UTC` takes the years 0 to 99 for 1900 to 1999
  const wallTime = new Date(0)

  wallTime.setUTCFullYear(year, read('month') - 1, read('day'))
  wallTime.setUTCHours(read('hour'), read('minute'), read('second'))

  return wallTime.getTime() - Math.floor(time / 1000) * 1000
}

/**
 * Turns times into what a clock on a wall shows, written as if it were UTC, and back: calendar arithmetic is then the same
 * in every zone. It remembers when the clock changes, since a chart asks for the time of every sample.
 *
 * @internal
 */
export class WallClock {
  readonly timeZone: TimeZoneName
  protected readonly isUtc: boolean
  protected readonly readOffset: (time: number) => number
  protected readonly days = new Map<number, DayOffsets>()
  protected lastDay = Number.NaN
  protected last: DayOffsets = { before: 0, after: 0, changesAt: 0 }

  constructor(timeZone: TimeZoneName) {
    this.timeZone = timeZone
    this.isUtc = timeZone === 'utc'
    if (timeZone === 'local' || this.isUtc) this.readOffset = time => -new Date(time).getTimezoneOffset() * MINUTE
    else {
      const formatter = createPartsFormatter(timeZone)

      this.readOffset = time => readZoneOffset(formatter, time)
    }
  }

  /** How far the clock is ahead of UTC at a time, in milliseconds. @hot */
  offsetAt(time: number): number {
    if (this.isUtc) return 0

    const day = Math.floor(time / DAY)

    if (day !== this.lastDay) this.selectDay(day)

    return time < this.last.changesAt ? this.last.before : this.last.after
  }

  /** What the clock shows at a time. @hot */
  toWall(time: number): number {
    return time + this.offsetAt(time)
  }

  /** When the clock shows a wall time: the first time of two, and the later side of an hour that is skipped. */
  fromWall(wall: number): number {
    if (this.isUtc) return wall

    const early = wall - this.offsetAt(wall - DAY)
    const late = wall - this.offsetAt(wall + DAY)
    const [first, second] = early < late ? [early, late] : [late, early]

    return this.toWall(first) === wall ? first : second
  }

  protected selectDay(day: number): void {
    // A date out of range, or none at all
    if (!(Math.abs(day) < 1e8)) return

    let offsets = this.days.get(day)

    if (offsets === undefined) {
      if (this.days.size >= MOST_DAYS) this.days.clear()

      offsets = this.findOffsets(day * DAY)
      this.days.set(day, offsets)
    }

    this.lastDay = day
    this.last = offsets
  }

  protected findOffsets(start: number): DayOffsets {
    const before = this.readOffset(start)
    const after = this.readOffset(start + DAY - 1)
    let low = start
    let high = start + DAY - 1

    if (before === after) return { before, after, changesAt: start }

    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2)

      if (this.readOffset(middle) === before) low = middle
      else high = middle
    }

    return { before, after, changesAt: high }
  }
}

const clocks = new Map<TimeZoneName, WallClock>()

/**
 * The clock of a time zone, one for the page.
 *
 * @internal
 */
export const readClock = (timeZone: TimeZoneName): WallClock => {
  let clock = clocks.get(timeZone)

  if (clock === undefined) {
    clock = new WallClock(timeZone)
    clocks.set(timeZone, clock)
  }

  return clock
}
