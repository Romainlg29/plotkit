import { describe, expect, it } from 'vitest'

import { fitTrend, SampleSeries } from '../src/index.js'
import { readStudentQuantile } from '../src/studentQuantile.js'

const x = Array.from({ length: 40 }, (_value, i) => i + 1)
/** Noise that is the same at each run, and even around 0. */
const noise = x.map(i => Math.sin(i * 12.9898) * 0.5)

describe('readStudentQuantile', () => {
  it('gives the values of the tables', () => {
    expect(readStudentQuantile(0.95, 1)).toBeCloseTo(12.706, 3)
    expect(readStudentQuantile(0.95, 2)).toBeCloseTo(4.303, 3)
    expect(readStudentQuantile(0.95, 3)).toBeCloseTo(3.182, 3)
    expect(readStudentQuantile(0.99, 10)).toBeCloseTo(3.169, 3)
    expect(readStudentQuantile(0.95, 1e6)).toBeCloseTo(1.96, 2)
  })
})

describe('fitTrend', () => {
  it('finds the line that samples lie on', () => {
    const trend = fitTrend({ x, y: x.map(value => 3 - 2 * value) })!

    expect(trend.coefficients[0]).toBeCloseTo(3)
    expect(trend.coefficients[1]).toBeCloseTo(-2)
    expect(trend.rSquared).toBeCloseTo(1)
    expect(trend.predict(100)).toBeCloseTo(-197)
  })

  it('gives the range of the textbook around the mean', () => {
    // Standard error of the slope 0.0577 and of the noise 0.1826, by hand
    const trend = fitTrend({ x: [1, 2, 3, 4], y: [2.1, 3.9, 6.2, 7.8] })!
    const [low, high] = trend.predictRange(2.5)

    expect(trend.coefficients[1]).toBeCloseTo(1.94)
    expect((low + high) / 2).toBeCloseTo(5)
    expect((high - low) / 2).toBeCloseTo((4.3027 * Math.sqrt(0.082 / 2)) / 2, 3)
    expect(trend.predictRange(10)[1] - trend.predictRange(10)[0]).toBeGreaterThan(high - low)
  })

  it.each([
    ['polynomial', (value: number) => 1 + 2 * value - 0.1 * value ** 2, [1, 2, -0.1]],
    ['exponential', (value: number) => 5 * Math.exp(0.1 * value), [5, 0.1]],
    ['logarithmic', (value: number) => 2 + 3 * Math.log(value), [2, 3]],
    ['power', (value: number) => 4 * value ** 1.5, [4, 1.5]],
  ] as const)('finds the numbers of a %s formula', (method, compute, expected) => {
    const trend = fitTrend({ x, y: x.map(value => compute(value)) }, { method })!

    for (const [i, value] of expected.entries()) expect(trend.coefficients[i]).toBeCloseTo(value, 6)

    expect(trend.predict(50)).toBeCloseTo(compute(50), 6)
  })

  it('keeps its digits on dates, at the highest degree', () => {
    const start = Date.UTC(2026, 0, 1)
    const compute = (day: number): number => ((day - 20) / 10) ** 3
    const trend = fitTrend({ x: x.map(day => start + day * 86_400_000), y: x.map(value => compute(value)) }, { method: 'polynomial', degree: 8 })!

    expect(trend.predict(start + 7.5 * 86_400_000)).toBeCloseTo(compute(7.5), 6)
  })

  it('leaves out gaps and what a logarithm has no place for', () => {
    const trend = fitTrend({ x: [-1, 0, 1, 2, 3], y: [9, 9, 2, Number.NaN, 2] }, { method: 'power' })!

    expect(trend.predict(2)).toBeCloseTo(2)
  })
})

describe('a local trend', () => {
  it('follows the samples around each place with a local trend, in any order', () => {
    const y = x.map((value, i) => Math.sin(value / 5) * 10 + noise[i]!)
    const order = x.map((_value, i) => (i * 7) % x.length)
    const trend = fitTrend({ x: order.map(i => x[i]!), y: order.map(i => y[i]!) }, { method: 'local', span: 0.2 })!
    const [low, high] = trend.predictRange(20)

    expect(trend.predict(31)).toBeCloseTo(Math.sin(6.2) * 10, 0)
    expect(trend.rSquared).toBeGreaterThan(0.95)
    expect(high).toBeGreaterThan(trend.predict(20))
    expect(low).toBeLessThan(trend.predict(20))
    expect(fitTrend({ x, y }, { method: 'local', span: 0.2 })!.predict(20)).toBeCloseTo(trend.predict(20))
  })

  it('reads a long series in both ways', () => {
    const count = 200_000
    const series = new SampleSeries({ y: Float32Array.from({ length: count }, (_value, i) => i / 1000 + noise[i % 40]!) })

    expect(fitTrend(series)!.coefficients[1]).toBeCloseTo(0.001, 5)
    expect(fitTrend(series, { method: 'local' })!.predict(100_000)).toBeCloseTo(100, 0)
  })
})

describe('fitTrend without enough to go by', () => {
  it('says nothing of too few samples, and says what is wrong with an option', () => {
    expect(fitTrend([])).toBeNull()
    expect(fitTrend([5])).toBeNull()
    expect(
      fitTrend([
        [1, 1],
        [1, 2],
      ]),
    ).toBeNull()
    expect(fitTrend([1, 2])!.predictRange(0)).toEqual([Number.NaN, Number.NaN])
    expect(() => fitTrend([1, 2], { degree: 9 })).toThrow(/'local'/)
    expect(() => fitTrend([1, 2], { span: 0 })).toThrow(/span/)
    expect(() => fitTrend([1, 2], { confidence: 95 })).toThrow(/0.95/)
  })
})
