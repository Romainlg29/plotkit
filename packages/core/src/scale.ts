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
