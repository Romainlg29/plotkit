import { describe, expect, it } from 'vitest'

import { linearTicks, logarithmicTicks, timeTicks } from '../src/index.js'

describe('ticks', () => {
  it('writes round values with the decimals their step needs', () => {
    const { values, format } = linearTicks(-0.2, 0.2, 4)

    expect(values.map(value => format(value))).toEqual(['−0.2', '−0.1', '0.0', '0.1', '0.2'])
  })

  it('takes a domain that runs down', () => {
    expect(linearTicks(10, 0, 5).values).toEqual([0, 2, 4, 6, 8, 10])
  })

  it('has no ticks for an empty or endless range', () => {
    expect(linearTicks(1, 1, 5).values).toEqual([])
    expect(linearTicks(0, Infinity, 5).values).toEqual([])
    expect(logarithmicTicks(-1, 10, 5).values).toEqual([])
  })

  it('never makes more ticks than an axis can hold', () => {
    for (let exponent = -12; exponent < 12; exponent++) {
      const { values } = linearTicks(0, 7.3 * 10 ** exponent, 6)

      expect(values.length).toBeGreaterThanOrEqual(4)
      expect(values.length).toBeLessThanOrEqual(10)
    }
  })

  it('marks powers of ten, and the steps between them when there is room', () => {
    expect(logarithmicTicks(1, 1000, 4).values).toEqual([1, 10, 100, 1000])
    expect(logarithmicTicks(1, 100, 10).values).toEqual([1, 2, 5, 10, 20, 50, 100])
    expect(logarithmicTicks(1, 1e7, 7).format(1e7)).toBe('10⁷')
  })

  it('marks round times', () => {
    const start = Date.UTC(2026, 0, 30)
    const hours = timeTicks(start, start + 24 * 3_600_000, 4, 'utc')
    const months = timeTicks(start, Date.UTC(2026, 11, 1), 10, 'utc')

    expect(hours.values.map(value => new Date(value).getUTCHours())).toEqual([0, 6, 12, 18, 0])
    expect(months.values.every(value => new Date(value).getUTCDate() === 1)).toBe(true)
    expect(timeTicks(0, 40 * 365.25 * 86_400_000, 4, 'utc').values.map(value => new Date(value).getUTCFullYear())).toEqual([1970, 1980, 1990, 2000, 2010])
  })
})
