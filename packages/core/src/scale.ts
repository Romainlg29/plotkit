import { linearTicks, logarithmicTicks, type Ticks } from './ticks.js'
import { timeTicks, type TimeZoneName } from './timeTicks.js'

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
}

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
 * Dates as milliseconds since 1970 (`Date.now()`, `date.getTime()`), with ticks on round clock and calendar times.
 *
 * @example
 * ```ts
 * import { AxisView, createTimeScale } from '@plotkit/core'
 * const day = new AxisView({ domain: [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)], scale: createTimeScale('utc') })
 * ```
 */
export const createTimeScale = (timeZone: TimeZoneName = 'local'): Scale => ({
  name: `time-${timeZone}`,
  forward: identity,
  inverse: identity,
  ticks: (start, end, count) => timeTicks(start, end, count, timeZone),
})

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
})
