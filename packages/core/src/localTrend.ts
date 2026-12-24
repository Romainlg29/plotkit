import type { SampleSeries } from './SampleSeries.js'
import { readStudentQuantile } from './studentQuantile.js'
import type { Trend } from './trend.js'

/** More samples than this are averaged with their neighbours first: every estimate reads all those around it. */
const MOST_GROUPS = 2000
/** A straight line needs two samples, and a third to be more than the line between them. */
const FEWEST_NEIGHBORS = 3

interface SortedSamples {
  readonly x: Float64Array
  readonly y: Float64Array
}

const sortSamples = (series: SampleSeries): SortedSamples => {
  const found: number[] = []

  for (let index = series.firstIndex; index < series.endIndex; index++) if (Number.isFinite(series.getX(index) + series.getY(index))) found.push(index)

  if (!series.sorted) found.sort((first, second) => series.getX(first) - series.getX(second))

  const count = Math.min(MOST_GROUPS, found.length)
  const [x, y] = [new Float64Array(count), new Float64Array(count)]

  for (let group = 0; group < count; group++) {
    const from = Math.floor((group * found.length) / count)
    const to = Math.floor(((group + 1) * found.length) / count)

    for (let i = from; i < to; i++) {
      x[group]! += series.getX(found[i]!) / (to - from)
      y[group]! += series.getY(found[i]!) / (to - from)
    }
  }

  return { x, y }
}

/** The first of the `count` samples nearest to `at`: they are next to each other. */
const findNeighbors = (x: Float64Array, at: number, count: number): number => {
  let [low, high] = [0, x.length - count]

  while (low < high) {
    const middle = (low + high) >> 1

    if (at - x[middle]! > x[middle + count]! - at) low = middle + 1
    else high = middle
  }

  return low
}

/** What the last call of `estimate` found: a line through the samples around a place, the near ones counting more. */
const local = { value: 0, spread: 0 }

/** @hot */
const estimate = ({ x, y }: SortedSamples, at: number, count: number): void => {
  const first = findNeighbors(x, at, count)
  const end = first + count
  // A little more, so that the furthest one still counts
  const reach = Math.max(at - x[first]!, x[end - 1]! - at) * 1.0001 || 1
  let weights = 0
  let sumX = 0
  let sumY = 0
  let sumXX = 0
  let sumXY = 0

  for (let i = first; i < end; i++) {
    const away = (x[i]! - at) / reach
    const near = 1 - Math.abs(away) ** 3
    const weight = near > 0 ? near * near * near : 0

    weights += weight
    sumX += weight * away
    sumY += weight * y[i]!
    sumXX += weight * away * away
    sumXY += weight * away * y[i]!
  }

  const determinant = weights * sumXX - sumX * sumX
  // All at one x: their mean
  const isFlat = !(determinant > 1e-12 * weights * weights)

  local.value = isFlat ? sumY / weights : (sumXX * sumY - sumX * sumXY) / determinant
  local.spread = 0
  for (let i = first; i < end; i++) {
    const away = (x[i]! - at) / reach
    const near = 1 - Math.abs(away) ** 3
    const weight = near > 0 ? near * near * near : 0
    const share = isFlat ? weight / weights : (weight * (sumXX - sumX * away)) / determinant

    local.spread += share * share
  }
}

/**
 * A trend that follows the samples around each place: LOESS, with straight lines.
 *
 * @internal
 */
export const fitLocalTrend = (series: SampleSeries, span: number, confidence: number): Trend | null => {
  const samples = sortSamples(series)
  const { x, y } = samples
  const { length } = x

  if (length < FEWEST_NEIGHBORS) return null

  const count = Math.max(FEWEST_NEIGHBORS, Math.min(length, Math.round(span * length)))
  const mean = y.reduce((sum, value) => sum + value, 0) / length
  let [left, total] = [0, 0]

  for (let i = 0; i < length; i++) {
    estimate(samples, x[i]!, count)
    left += (y[i]! - local.value) ** 2
    total += (y[i]! - mean) ** 2
  }

  // About how many numbers a curve this supple fits
  const freedom = Math.max(1, length - (2.4 * length) / count)
  const reach = readStudentQuantile(confidence, freedom) * Math.sqrt(left / freedom)
  const read = (at: number): typeof local => {
    estimate(samples, at, count)

    return local
  }

  return {
    coefficients: [],
    rSquared: total === 0 ? 1 : 1 - left / total,
    predict: at => read(at).value,
    predictRange: at => {
      const { value, spread } = read(at)
      const away = reach * Math.sqrt(spread)

      return [value - away, value + away]
    },
  }
}
