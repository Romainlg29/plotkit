import { linearTicks, logarithmicTicks, symmetricLogarithmicTicks, type Ticks } from './ticks.js'
import { createTimeDescription, timeTicks } from './timeTicks.js'
import { readClock, type TimeZoneName } from './WallClock.js'

/** A range of data values, from the left (or bottom) of the plot to the right (or top). The first can be the larger one. */
export type Domain = readonly [start: number, end: number]

/**
 * How values spread along an axis. `forward` maps a value to a position on a straight line, where the views pan and zoom, and
 * `inverse` maps it back; the GPU only sees positions, so any monotonic pair works.
 *
 * @example
 * ```ts
 * import { linearTicks, type Scale } from '@plotkit/core'
 * const squareRootScale: Scale = {
 *   name: 'square-root',
 *   forward: value => Math.sqrt(value),
 *   inverse: position => position * position,
 *   ticks: linearTicks,
 * }
 * ```
 */
export interface Scale {
  readonly name: string
  forward(value: number): number
  inverse(position: number): number
  /** Round values between `start` and `end`, about `count` of them, and how to write them. */
  ticks(start: number, end: number, count: number): Ticks
  /** The domain of a view that is given none. Default: what its marks draw. */
  readonly domain?: Domain
  /** Writes one value in full, such as a date with its time, where `ticks` only says what tells two apart. Default: a number. */
  describe?(value: number): string
  /**
   * The position some way from a value, for the edges of a bar. Default: that of `value + distance`. A scale that leaves values out says
   * otherwise, or a bar next to a gap would lose its half in it.
   */
  offset?(value: number, distance: number): number
}

/**
 * Where the edge of something `distance` away from its middle stands, such as a bar's: use it in a mark of your own in place of
 * `scale.forward(value + distance)`, which goes wrong next to a weekend that is left out.
 *
 * @example
 * ```ts
 * import { linearScale, offsetPosition } from '@plotkit/core'
 * const [left, right] = [offsetPosition(linearScale, 3, -0.4), offsetPosition(linearScale, 3, 0.4)]
 * ```
 * @hot
 */
export const offsetPosition = (scale: Scale, value: number, distance: number): number =>
  scale.offset === undefined ? scale.forward(value + distance) : scale.offset(value, distance)

/**
 *
 */
const identity = (value: number): number => value

/**
 * Equal steps for equal differences: the default.
 *
 * @example
 * ```ts
 * import { AxisView, linearScale } from '@plotkit/core'
 * const view = new AxisView({ domain: [0, 100], scale: linearScale })
 * ```
 */
export const linearScale: Scale = { name: 'linear', forward: identity, inverse: identity, ticks: linearTicks }

/**
 * Equal steps for equal ratios, in powers of ten. Values at or below zero have no position and leave a gap.
 *
 * @example
 * ```ts
 * import { AxisView, logarithmicScale } from '@plotkit/core'
 * const frequency = new AxisView({ domain: [20, 20_000], scale: logarithmicScale })
 * ```
 */
export const logarithmicScale: Scale = {
  name: 'logarithmic',
  /**
   *
   */
  forward: value => (value > 0 ? Math.log10(value) : Number.NaN),
  /**
   *
   */
  inverse: position => 10 ** position,
  ticks: logarithmicTicks,
}

/**
 * Logarithmic on both sides of zero, and even close to it: for values that go from large gains to large losses, or down to none
 * at all. Below `threshold` differences count, above it ratios do. Choose the smallest size that matters.
 *
 * @example
 * ```ts
 * import { AxisView, createSymmetricLogarithmicScale } from '@plotkit/core'
 * const change = new AxisView({ domain: [-10_000, 1_000_000], scale: createSymmetricLogarithmicScale(10) })
 * ```
 */
export const createSymmetricLogarithmicScale = (threshold = 1): Scale => {
  if (!(threshold > 0) || !Number.isFinite(threshold)) throw new Error(`createSymmetricLogarithmicScale: the threshold must be above 0, not ${threshold}.`)

  return {
    name: 'symmetric-logarithmic',
    forward: value => Math.sign(value) * Math.log10(1 + Math.abs(value) / threshold),
    inverse: position => Math.sign(position) * threshold * (10 ** Math.abs(position) - 1),
    ticks: (start, end, count) => symmetricLogarithmicTicks(start, end, count, threshold),
  }
}

/**
 * Dates as milliseconds since 1970 (`Date.now()`, `date.getTime()`), with ticks on round clock and calendar times: the
 * reader's, UTC, or those of a place such as `'Europe/Paris'`. To leave out nights and weekends, use `createBusinessTimeScale`.
 *
 * @example
 * ```ts
 * import { AxisView, createTimeScale } from '@plotkit/core'
 * const day = new AxisView({ domain: [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)], scale: createTimeScale('utc') })
 * ```
 */
export const createTimeScale = (timeZone: TimeZoneName = 'local'): Scale => {
  // Refuses an unknown zone here, not in the middle of a frame
  readClock(timeZone)

  return {
    name: `time-${timeZone}`,
    forward: identity,
    inverse: identity,
    ticks: (start, end, count) => timeTicks(start, end, count, timeZone),
    describe: createTimeDescription(timeZone),
  }
}

/** Room for a category's name next to the usual room for a number: they are read one by one. */
const NAMES_PER_TICK = 2

/**
 * Names in a row, such as the bars of a bar chart. The first is the value 0, the next 1, and each has a width of 1.
 *
 * @example
 * ```ts
 * import { AxisView, createCategoryScale } from '@plotkit/core'
 * const days = new AxisView({ scale: createCategoryScale(['Mon', 'Tue', 'Wed']) })
 * console.log(days.domain) // [-0.5, 2.5]
 * ```
 */
export const createCategoryScale = (names: readonly string[]): Scale => ({
  name: 'category',
  forward: identity,
  inverse: identity,
  domain: [-0.5, Math.max(1, names.length) - 0.5],
  ticks: (start, end, count) => {
    const first = Math.max(0, Math.ceil(Math.min(start, end)))
    const last = Math.min(names.length - 1, Math.floor(Math.max(start, end)))
    const step = Math.max(1, Math.ceil((last - first + 1) / (count * NAMES_PER_TICK)))
    const values: number[] = []

    for (let index = Math.ceil(first / step) * step; index <= last; index += step) values.push(index)

    return { values, format: value => names[value] ?? '' }
  },
  describe: value => names[Math.round(value)] ?? '',
})
