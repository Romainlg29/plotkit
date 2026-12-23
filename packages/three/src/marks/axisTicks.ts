import { type AxisView, linearScale, type Ticks } from '@plotkit/core'

/** The usual room for one tick, in pixels: wider across, where labels stand side by side. */
const PIXELS_PER_TICK = { horizontal: 90, vertical: 48 } as const

const cache = new WeakMap<AxisView, { version: number; count: number; ticks: Ticks }>()

/**
 * The ticks of a view over a length in pixels. The grid and the axis of a view ask for the same ones and get them once. @internal
 * @example
 *
 * @internal
 */
export const readTicks = (view: AxisView, lengthPixels: number, direction: 'horizontal' | 'vertical', wanted?: number): Ticks => {
  const count = wanted ?? Math.max(2, Math.round(lengthPixels / PIXELS_PER_TICK[direction]))
  const known = cache.get(view)

  if (known?.version === view.version && known.count === count) return known.ticks

  const ticks = view.scale.ticks(view.start, view.end, count)

  cache.set(view, { version: view.version, count, ticks })

  return ticks
}

/** Ticks around a circle, as fractions of the turn. */
export interface TurnTicks {
  readonly fractions: readonly number[]
  readonly format: (value: number) => string
}

const formatDegrees = (value: number): string => `${Math.round(value)}°`

/**
 * The ticks around a polar plot: an even division of a view of numbers, which are angles more often than not, and the scale's
 * own ticks for names and dates.
 * @example
 *
 * @internal
 */
export const readTurnTicks = (view: AxisView, isFullTurn: boolean, wanted = 12): TurnTicks => {
  if (view.scale !== linearScale) {
    const { values, format } = readTicks(view, 0, 'horizontal', wanted)

    return { fractions: values.map(value => view.toFraction(value)), format }
  }

  return { fractions: Array.from({ length: wanted + (isFullTurn ? 0 : 1) }, (_value, i) => i / wanted), format: formatDegrees }
}
