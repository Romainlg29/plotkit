import type { AxisView } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'

/**
 * Where two fractions of the views (0 at their start, 1 at their end) lie in the plot, in pixels from its top left. @internal
 * @example
 *
 * @internal
 */
export const placeFraction = (frame: PlotFrame, across: number, up: number): [x: number, y: number] => {
  const { polar, left, right, top, bottom } = frame

  if (polar === null) return [left + across * (right - left), bottom - up * (bottom - top)]

  const angle = polar.startRadians + across * polar.sweepRadians
  const radius = polar.innerRadius + up * (polar.outerRadius - polar.innerRadius)

  return [polar.centerX + Math.cos(angle) * radius, polar.centerY + Math.sin(angle) * radius]
}

/**
 * The same for a value of each view. @internal
 * @example
 *
 * @internal
 */
export const placeValue = (
  frame: PlotFrame,
  x: number,
  y: number,
  views: { x?: AxisView | undefined; y?: AxisView | undefined } = {},
): [x: number, y: number] => placeFraction(frame, (views.x ?? frame.x).toFraction(x), (views.y ?? frame.y).toFraction(y))

/**
 * On the middle of a device pixel, so that a line one pixel wide fills one and not half of two. @internal
 * @example
 *
 * @internal
 */
export const snapToPixel = (position: number, pixelRatio: number): number => (Math.floor(position * pixelRatio) + 0.5) / pixelRatio

/** Points per full turn of a circle. */
const CIRCLE_POINTS = 180

/**
 * Adds an arc to a list of separate lines (x and y of both ends of each). @internal
 * @example
 *
 * @internal
 */
export const addArc = (lines: number[], frame: PlotFrame, up: number): void => {
  const steps = Math.max(2, Math.ceil((Math.abs(frame.polar?.sweepRadians ?? 0) / (Math.PI * 2)) * CIRCLE_POINTS))

  for (let i = 0; i < steps; i++) lines.push(...placeFraction(frame, i / steps, up), ...placeFraction(frame, (i + 1) / steps, up))
}

/**
 * Whether the end of x meets its start.
 * @example
 *
 * @internal
 */
export const isFullTurn = ({ sweepRadians }: NonNullable<PlotFrame['polar']>): boolean => Math.abs(Math.abs(sweepRadians) - Math.PI * 2) < 1e-6
