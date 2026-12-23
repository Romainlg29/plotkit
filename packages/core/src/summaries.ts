import type { NumberList } from './SampleSeries.js'

/** How many values fall in each of some even ranges. */
export interface Histogram {
  /** The middle of each range: pass the histogram to a bar mark as `data`. */
  readonly x: readonly number[]
  /** How many values each holds. */
  readonly y: readonly number[]
  /** How wide the ranges are: pass it as `barWidth`. */
  readonly binWidth: number
}

/** The options of `createHistogram`. */
export interface HistogramOptions {
  /** How many ranges. Default: the square root of the number of values, 100 at most. */
  bins?: number
  /** Where the first one starts and the last one ends; values outside are left out. Default: the lowest and highest value. */
  range?: readonly [start: number, end: number]
}

const MOST_BINS = 100

/**
 * Counts values in even ranges, for a bar mark. NaN is left out.
 *
 * @example
 * ```ts
 * import { createHistogram } from '@plotkit/core'
 * import { BarMark } from '@plotkit/three'
 * const histogram = createHistogram([1, 2, 2, 3, 3, 3], { bins: 3 })
 * const bars = new BarMark({ data: histogram, barWidth: histogram.binWidth })
 * ```
 */
export const createHistogram = (values: NumberList, options: HistogramOptions = {}): Histogram => {
  const { bins = Math.min(MOST_BINS, Math.max(1, Math.ceil(Math.sqrt(values.length)))) } = options

  if (!Number.isInteger(bins) || bins < 1) throw new Error(`createHistogram: bins must be a whole number above 0, not ${bins}.`)

  const [start, end] = options.range ?? findRange(values)
  const binWidth = (end - start) / bins || 1
  const y = Array.from({ length: bins }, () => 0)

  for (let i = 0; i < values.length; i++) {
    const value = values[i]!

    // The end belongs to the last range
    if (value >= start && value <= end) y[Math.min(bins - 1, Math.floor((value - start) / binWidth))]!++
  }

  return { x: y.map((_count, i) => start + (i + 0.5) * binWidth), y, binWidth }
}

const findRange = (values: NumberList): [start: number, end: number] => {
  let lowest = Infinity
  let highest = -Infinity

  for (let i = 0; i < values.length; i++) {
    const value = values[i]!

    if (value < lowest) lowest = value

    if (value > highest) highest = value
  }

  return lowest <= highest ? [lowest, highest] : [0, 1]
}

/** Five numbers that stand for many: what a box plot draws. */
export interface BoxSummary {
  /** The lowest and highest value that are no outliers. */
  readonly low: number
  readonly high: number
  /** A quarter of the values are below, and a quarter above. */
  readonly lowerQuartile: number
  readonly upperQuartile: number
  readonly median: number
  /** Values further from the box than one and a half times its height. */
  readonly outliers: readonly number[]
}

const OUTLIER_REACH = 1.5

/** The value a fraction of the way through sorted ones, between two when it falls there. */
const readQuantile = (sorted: ArrayLike<number>, fraction: number): number => {
  const place = (sorted.length - 1) * fraction
  const below = Math.floor(place)
  const low = sorted[below]!

  return low + (sorted[Math.min(sorted.length - 1, below + 1)]! - low) * (place - below)
}

/**
 * Sums up values as the box of a box plot. NaN is left out. Null without values.
 *
 * @example
 * ```ts
 * import { summarizeBox } from '@plotkit/core'
 * const box = summarizeBox([1, 2, 3, 4, 100])
 * console.log(box?.median, box?.outliers) // 3, [100]
 * ```
 */
export const summarizeBox = (values: NumberList): BoxSummary | null => {
  const sorted = Float64Array.from(values)
    .filter(value => !Number.isNaN(value))
    .toSorted()

  if (sorted.length === 0) return null

  const lowerQuartile = readQuantile(sorted, 0.25)
  const upperQuartile = readQuantile(sorted, 0.75)
  const reach = (upperQuartile - lowerQuartile) * OUTLIER_REACH
  const isUsual = (value: number): boolean => value >= lowerQuartile - reach && value <= upperQuartile + reach
  const usual = sorted.filter(value => isUsual(value))

  return {
    low: usual[0]!,
    high: usual.at(-1)!,
    lowerQuartile,
    upperQuartile,
    median: readQuantile(sorted, 0.5),
    outliers: [...sorted.filter(value => !isUsual(value))],
  }
}

/** One slice of a whole. */
export interface Slice {
  readonly value: number
  /** Its part of the whole, from 0 to 1. */
  readonly fraction: number
  /** Where it starts and ends when the slices are laid out from 0 to 1, and the middle: the x of a label. */
  readonly start: number
  readonly end: number
  readonly middle: number
}

/**
 * Lays values out one after the other from 0 to 1, as a `PieMark` does: for the labels of one.
 *
 * @example
 * ```ts
 * import { createSlices } from '@plotkit/core'
 * const labels = createSlices([60, 40]).map(({ fraction, middle }) => ({ text: `${Math.round(fraction * 100)}%`, x: middle, y: 0.7 }))
 * ```
 */
export const createSlices = (values: NumberList): Slice[] => {
  const sizes = Array.from(values, value => (Number.isNaN(value) ? 0 : Math.max(0, value)))
  const total = sizes.reduce((sum, value) => sum + value, 0) || 1
  let start = 0

  return sizes.map(value => {
    const fraction = value / total
    const slice = { value, fraction, start, end: start + fraction, middle: start + fraction / 2 }

    start += fraction

    return slice
  })
}

/** How often values are near each of some even places. */
export interface Density {
  /** The places, from below the lowest value to above the highest. */
  readonly places: readonly number[]
  /** How dense the values are there: the area under them is 1. */
  readonly densities: readonly number[]
}

/** The options of `estimateDensity`. */
export interface DensityOptions {
  /** How many places. Default: 64. */
  points?: number
  /** How far each value spreads: more is smoother. Default: from how the values spread (Silverman's rule). */
  bandwidth?: number
}

/** A value's spread is as good as over this many bandwidths away. */
const DENSITY_REACH = 3

/** The smaller of two measures of spread, so that a few outliers do not flatten the curve. */
const findBandwidth = (sorted: Float64Array): number => {
  const mean = sorted.reduce((sum, value) => sum + value, 0) / sorted.length
  const deviation = Math.sqrt(sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / sorted.length)
  const quartiles = (readQuantile(sorted, 0.75) - readQuantile(sorted, 0.25)) / 1.34
  const spread = quartiles > 0 ? Math.min(deviation, quartiles) : deviation

  return 0.9 * (spread || 1) * sorted.length ** -0.2
}

/**
 * A smooth curve of how often values come, as a violin plot draws on both sides. NaN is left out. Null without values.
 *
 * @example
 * ```ts
 * import { estimateDensity } from '@plotkit/core'
 * import { AreaMark } from '@plotkit/three'
 * const density = estimateDensity([1, 2, 2, 3, 7])
 * const curve = density && new AreaMark({ data: { x: density.places, y: density.densities } })
 * ```
 */
export const estimateDensity = (values: NumberList, { points = 64, bandwidth }: DensityOptions = {}): Density | null => {
  const sorted = Float64Array.from(values)
    .filter(value => !Number.isNaN(value))
    .toSorted()

  if (sorted.length === 0) return null

  const width = bandwidth ?? findBandwidth(sorted)

  if (!(width > 0) || points < 2) throw new Error(`estimateDensity: bandwidth must be above 0 (${width}) and points at least 2 (${points}).`)

  const start = sorted[0]! - DENSITY_REACH * width
  const step = (sorted.at(-1)! + DENSITY_REACH * width - start) / (points - 1)
  const scale = 1 / (sorted.length * width * Math.sqrt(2 * Math.PI))
  const places = Array.from({ length: points }, (_empty, i) => start + i * step)

  return { places, densities: places.map(place => scale * sorted.reduce((sum, value) => sum + Math.exp(-0.5 * ((place - value) / width) ** 2), 0)) }
}
