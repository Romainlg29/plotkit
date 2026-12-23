import type { AxisView, Ticks } from '@plotkit/core'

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
