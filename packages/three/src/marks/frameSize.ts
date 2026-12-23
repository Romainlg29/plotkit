import type { PlotFrame } from '../PlotFrame.js'

/**
 * How many device pixels the x view is spread over: the area's width, or the outer circle of a polar plot. @internal
 * @example
 *
 * @internal
 */
export const readDevicePixels = ({ polar, left, right, pixelRatio }: PlotFrame): number =>
  pixelRatio * (polar === null ? right - left : Math.abs(polar.sweepRadians) * polar.outerRadius)
