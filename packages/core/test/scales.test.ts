import { describe, expect, it } from 'vitest'

import {
  AxisView,
  createBusinessTimeScale,
  createSymmetricLogarithmicScale,
  createTimeScale,
  offsetPosition,
  type Scale,
  symmetricLogarithmicTicks,
  timeTicks,
} from '../src/index.js'

const HOUR = 3_600_000
const DAY = 24 * HOUR

const writeTicks = ({ ticks }: Scale, start: number, end: number, count: number): string[] => {
  const { values, format } = ticks(start, end, count)

  return values.map(value => format(value))
}

describe('a named time zone', () => {
  it('puts ticks on its own round hours and days', () => {
    // Midnight in New York is 5:00 UTC in winter
    const start = Date.UTC(2026, 0, 1, 5)

    expect(timeTicks(start, start + DAY, 4, 'America/New_York').values).toEqual([0, 6, 12, 18, 24].map(hour => start + hour * HOUR))
    // India is five hours and a half ahead
    expect(timeTicks(start, start + 4 * HOUR, 4, 'Asia/Kolkata').values.every(value => (value + 5.5 * HOUR) % HOUR === 0)).toBe(true)
  })

  it('goes through the hour a clock skips, and the one it repeats', () => {
    // Paris goes from 2:00 to 3:00 at 1:00 UTC on 29 March 2026, and back on 25 October
    const spring = Date.UTC(2026, 2, 29, 1)
    const autumn = Date.UTC(2026, 9, 25, 1)

    expect(timeTicks(spring - 2 * HOUR, spring + 2 * HOUR, 4, 'Europe/Paris').values).toEqual([-2, -1, 0, 1, 2].map(hour => spring + hour * HOUR))
    expect(timeTicks(autumn - 0.25 * HOUR, autumn + 0.25 * HOUR, 3, 'Europe/Paris').values).toEqual([-10, 0, 10].map(minute => autumn + minute * 60_000))
    // Days are 23 and 25 hours apart there, and still start at midnight
    const days = timeTicks(spring - 2 * DAY, spring + 2 * DAY, 4, 'Europe/Paris').values

    expect(days.map(value => new Date(value).getUTCHours())).toEqual([23, 23, 22, 22])
  })

  it('names the day after when midnight itself is skipped', () => {
    // Cairo went from 0:00 to 1:00 on 26 April 2024
    const { values, format } = timeTicks(Date.UTC(2024, 3, 24), Date.UTC(2024, 3, 28), 4, 'Africa/Cairo')
    const names = values.map(value => format(value))

    expect(new Set(names).size).toBe(names.length)
  })

  it('refuses a zone that does not exist', () => {
    expect(() => createTimeScale('Europe/Atlantis')).toThrow(/"Europe\/Atlantis" is no time zone.*'Europe\/Paris'/)
  })
})

describe('a logarithmic scale through zero', () => {
  const scale = createSymmetricLogarithmicScale(1)

  it('places zero and both signs, and finds them back', () => {
    for (const value of [-1e6, -3, -0.01, 0, 0.5, 7, 1e9]) expect(scale.inverse(scale.forward(value))).toBeCloseTo(value, 2)

    expect(scale.forward(0)).toBe(0)
    expect(scale.forward(-100)).toBe(-scale.forward(100))
    expect(new AxisView({ domain: [-100, 100], scale }).toFraction(0)).toBe(0.5)
  })

  it('marks zero and powers of ten', () => {
    expect(symmetricLogarithmicTicks(-100, 100, 5, 1).values).toEqual([-100, -10, -1, 0, 1, 10, 100])
    expect(writeTicks(scale, -1e6, 1e6, 6)).toContain('−10⁶')
    expect(symmetricLogarithmicTicks(0, 5, 5, 1).values).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('never makes more ticks than an axis can hold, or fewer than two', () => {
    for (const threshold of [0.001, 1, 5, 1000]) {
      for (let exponent = -4; exponent < 14; exponent++) {
        for (const low of [0, -(10 ** exponent), -1, 10 ** (exponent - 3)]) {
          const { values } = symmetricLogarithmicTicks(low, 3 * 10 ** exponent, 5, threshold)

          expect(values.length, `${low} to 3e${exponent} past ${threshold}`).toBeGreaterThanOrEqual(2)
          expect(values.length, `${low} to 3e${exponent} past ${threshold}`).toBeLessThanOrEqual(11)
          expect(values).toEqual([...values].toSorted((first, second) => first - second))
        }
      }
    }
  })

  it('refuses a threshold of zero', () => {
    expect(() => createSymmetricLogarithmicScale(0)).toThrow(/above 0/)
  })
})

describe('business time', () => {
  // Friday 18 December 2026
  const friday = Date.UTC(2026, 11, 18)
  const weekdays = createBusinessTimeScale({ timeZone: 'utc' })
  const session = createBusinessTimeScale({ timeZone: 'America/New_York', hours: [9.5, 16], holidays: ['2026-12-25'] })
  // 9:30 in New York
  const opening = Date.UTC(2026, 11, 18, 14, 30)

  it('leaves no room for a weekend', () => {
    expect(weekdays.forward(friday + 3 * DAY) - weekdays.forward(friday)).toBe(DAY)
    expect(weekdays.forward(friday + 1.5 * DAY)).toBe(weekdays.forward(friday + 3 * DAY))
    expect(weekdays.forward(friday + 7 * DAY) - weekdays.forward(friday)).toBe(5 * DAY)
  })

  it('leaves none for nights and holidays', () => {
    const length = 6.5 * HOUR

    expect(session.forward(opening + 3 * DAY) - session.forward(opening)).toBe(length)
    expect(session.forward(opening + 5 * HOUR) - session.forward(opening)).toBe(5 * HOUR)
    // Thursday 24 to Monday 28: Friday is a holiday
    expect(session.forward(opening + 10 * DAY) - session.forward(opening + 6 * DAY)).toBe(length)
  })

  it('finds every open time back, before 1970 and across clock changes', () => {
    for (const scale of [
      weekdays,
      session,
      createBusinessTimeScale({ timeZone: 'Europe/Paris', days: [0, 1, 2, 3, 6], holidays: ['2026-03-30', '2026-03-31', '2020-01-01'] }),
    ]) {
      let previous = Number.NEGATIVE_INFINITY

      for (let position = scale.forward(Date.UTC(1969, 11, 1)); position < scale.forward(Date.UTC(1970, 1, 1)); position += HOUR * 1.7) {
        expect(scale.forward(scale.inverse(position))).toBeCloseTo(position, 2)
      }

      for (let time = Date.UTC(2026, 2, 20); time < Date.UTC(2026, 3, 5); time += HOUR / 2) {
        const position = scale.forward(time)

        expect(position).toBeGreaterThanOrEqual(previous)
        expect(scale.forward(scale.inverse(position))).toBeCloseTo(position, 2)
        previous = position
      }
    }
  })

  it('keeps a bar whole next to a gap', () => {
    const monday = friday + 3 * DAY

    expect(offsetPosition(weekdays, monday, 0.4 * DAY) - offsetPosition(weekdays, monday, -0.4 * DAY)).toBeCloseTo(0.8 * DAY, 3)
  })

  it('writes the day where it opens, then its hours', () => {
    expect(writeTicks(session, opening, opening + 3 * DAY + 6.5 * HOUR, 8)).toEqual(['Dec 18', '12:00', '14:00', 'Dec 21', '12:00', '14:00'])
  })

  it('marks only open days, never two at one place', () => {
    for (const days of [4, 10, 30, 90, 400, 3000]) {
      for (const scale of [weekdays, session]) {
        const { values } = scale.ticks(friday, friday + days * DAY, 6)
        const positions = values.map(value => scale.forward(value))

        expect(values.length, `${days} days`).toBeGreaterThanOrEqual(2)
        expect(values.length, `${days} days`).toBeLessThanOrEqual(12)
        expect(new Set(positions).size).toBe(values.length)
        for (const value of values) expect([1, 2, 3, 4, 5]).toContain(new Date(value).getUTCDay())
      }
    }
  })

  it('says how to write what it refuses', () => {
    expect(() => createBusinessTimeScale({ hours: [16, 9] })).toThrow(/hours must go/)
    expect(() => createBusinessTimeScale({ days: [7] })).toThrow(/0 \(Sunday\)/)
    expect(() => createBusinessTimeScale({ holidays: ['25/12/2026'] })).toThrow(/'2026-12-25'/)
  })
})
