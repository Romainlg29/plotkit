import { LeastSquares } from './leastSquares.js'
import { fitLocalTrend } from './localTrend.js'
import type { SampleSeries } from './SampleSeries.js'
import type { Domain } from './scale.js'
import { readStudentQuantile } from './studentQuantile.js'
import { type SampleData, toSampleSeries } from './toSampleSeries.js'

/**
 * The shape of a trend: a straight line, a polynomial, `a * exp(b * x)`, `a + b * ln(x)`, `a * x ** b`, or `'local'`, which has no
 * formula and follows the samples around each place (LOESS).
 */
export type TrendMethod = 'linear' | 'polynomial' | 'exponential' | 'logarithmic' | 'power' | 'local'

/** The options of `fitTrend`. */
export interface TrendOptions {
  /** Default: `'linear'`. */
  method?: TrendMethod
  /** The highest power of a polynomial, from 1 to 8. Default: 2. */
  degree?: number
  /** How much of the samples a `'local'` trend looks at for each place, up to 1: less follows them more closely. Default: 0.5. */
  span?: number
  /** How sure `predictRange` is to hold the true trend, between 0 and 1. Default: 0.95. */
  confidence?: number
}

/** A trend through samples. */
export interface Trend {
  /**
   * The numbers of its formula: `[a, b, c…]` of `a + b * x + c * x ** 2…` for a line and a polynomial, `[a, b]` for the others, and none
   * for a local one.
   */
  readonly coefficients: readonly number[]
  /** How much of the way the values vary it explains: 1 for all of it, 0 for no more than their mean. */
  readonly rSquared: number
  /** The y of the trend at an x. */
  predict(x: number): number
  /** From where to where the true trend may lie at an x. NaN with too few samples to tell. */
  predictRange(x: number): Domain
}

const HIGHEST_DEGREE = 8

const isLogarithmicX = (method: TrendMethod): boolean => method === 'logarithmic' || method === 'power'
const isLogarithmicY = (method: TrendMethod): boolean => method === 'exponential' || method === 'power'

/** Powers of numbers from -1 to 1 can be told apart; those of a date cannot. */
interface Placement {
  readonly middle: number
  readonly half: number
}

const readX = (method: TrendMethod, x: number): number => (isLogarithmicX(method) ? Math.log(x) : x)
const readY = (method: TrendMethod, y: number): number => (isLogarithmicY(method) ? Math.log(y) : y)

const findPlacement = (series: SampleSeries, method: TrendMethod): Placement => {
  let [low, high] = [Infinity, -Infinity]

  for (let index = series.firstIndex; index < series.endIndex; index++) {
    const x = readX(method, series.getX(index))

    if (!Number.isFinite(x + readY(method, series.getY(index)))) continue

    low = Math.min(low, x)
    high = Math.max(high, x)
  }

  return low <= high ? { middle: (low + high) / 2, half: (high - low) / 2 || 1 } : { middle: 0, half: 1 }
}

/** @hot */
const writePowers = (row: Float64Array, place: number): void => {
  let power = 1

  for (let i = 0; i < row.length; i++) {
    row[i] = power
    power *= place
  }
}

/** @hot */
const evaluatePolynomial = (factors: Float64Array, place: number): number => {
  let value = 0

  for (let i = factors.length - 1; i >= 0; i--) value = value * place + factors[i]!

  return value
}

/** The factors of a polynomial times (x - middle) / half. */
const multiplyByPlace = (powers: readonly number[], { middle, half }: Placement): number[] =>
  [0, ...powers].map((power, i) => (power - middle * (powers[i] ?? 0)) / half)

/** The factors of the powers of x, from those of the powers of its place. */
const expandPowers = (factors: Float64Array, placement: Placement): number[] => {
  let powers = [1]
  const expanded = Array.from(factors, () => 0)

  for (const factor of factors) {
    for (const [i, power] of powers.entries()) expanded[i]! += factor * power

    powers = multiplyByPlace(powers, placement)
  }

  return expanded
}

/** How far the samples are from a trend, next to how far they are from their mean. */
const measureResiduals = (
  series: SampleSeries,
  method: TrendMethod,
  predict: (x: number) => number,
): { readonly rSquared: number; readonly left: number; readonly count: number } => {
  let [count, mean, total, distances, left] = [0, 0, 0, 0, 0]

  for (let index = series.firstIndex; index < series.endIndex; index++) {
    const x = series.getX(index)
    const y = series.getY(index)

    if (!Number.isFinite(readX(method, x) + readY(method, y))) continue

    const predicted = predict(x)
    const away = y - mean

    count++
    mean += away / count
    total += away * (y - mean)
    distances += (y - predicted) ** 2
    left += (readY(method, y) - readY(method, predicted)) ** 2
  }

  return { rSquared: total === 0 ? 1 : 1 - distances / total, left, count }
}

const checkOptions = ({ degree = 2, span = 0.5, confidence = 0.95 }: TrendOptions): void => {
  if (!Number.isInteger(degree) || degree < 1 || degree > HIGHEST_DEGREE) {
    throw new Error(`fitTrend: degree goes from 1 to ${HIGHEST_DEGREE}, not ${degree}. For a line that turns more often, use the method 'local'.`)
  }

  if (!(span > 0) || span > 1) throw new Error(`fitTrend: span is a part of the samples, above 0 and up to 1, not ${span}.`)

  if (!(confidence > 0) || confidence >= 1) throw new Error(`fitTrend: confidence goes between 0 and 1, such as 0.95, not ${confidence}.`)
}

const fitFormula = (series: SampleSeries, method: TrendMethod, size: number): { squares: LeastSquares; placement: Placement } => {
  const placement = findPlacement(series, method)
  const squares = new LeastSquares(size)

  for (let index = series.firstIndex; index < series.endIndex; index++) {
    const place = (readX(method, series.getX(index)) - placement.middle) / placement.half
    const value = readY(method, series.getY(index))

    if (!Number.isFinite(place + value)) continue

    writePowers(squares.row, place)
    squares.add(value, 1)
  }

  return { squares, placement }
}

/**
 * Fits a trend through samples: what a `TrendMark` draws, to read its formula or to predict with. A NaN is left out, and so are the values
 * that a logarithm has no place for. Null when there are too few samples.
 *
 * @example
 * ```ts
 * import { fitTrend } from '@plotkit/core'
 * const trend = fitTrend({ x: [1, 2, 3, 4], y: [2.1, 3.9, 6.2, 7.8] })
 * console.log(trend?.coefficients, trend?.rSquared, trend?.predict(5))
 * ```
 */
export const fitTrend = (data: SampleData, options: TrendOptions = {}): Trend | null => {
  const { method = 'linear', degree = 2, span = 0.5, confidence = 0.95 } = options
  const series = toSampleSeries(data)

  checkOptions(options)
  if (method === 'local') return fitLocalTrend(series, span, confidence)

  const size = method === 'polynomial' ? degree + 1 : 2
  const { squares, placement } = fitFormula(series, method, size)
  const fit = squares.solve()

  if (fit === null) return null

  const { factors, spread } = fit
  const row = new Float64Array(size)
  const writeY = isLogarithmicY(method) ? Math.exp : (value: number) => value
  const readPlace = (x: number): number => (readX(method, x) - placement.middle) / placement.half
  const evaluate = (x: number): number => evaluatePolynomial(factors, readPlace(x))
  const predict = (x: number): number => writeY(evaluate(x))
  const { rSquared, left, count } = measureResiduals(series, method, predict)
  const freedom = count - size
  const reach = freedom > 0 ? readStudentQuantile(confidence, freedom) * Math.sqrt(left / freedom) : Number.NaN
  const [first, ...others] = expandPowers(factors, placement)

  return {
    coefficients: [writeY(first!), ...others],
    rSquared,
    predict,
    predictRange: x => {
      const value = evaluate(x)

      writePowers(row, readPlace(x))
      const variance = row.reduce((sum, power, i) => sum + power * row.reduce((inner, other, j) => inner + other * spread[i * size + j]!, 0), 0)
      const away = reach * Math.sqrt(Math.max(0, variance))

      return [writeY(value - away), writeY(value + away)]
    },
  }
}
