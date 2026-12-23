import type { AxisView } from '@plotkit/core'

import type { PlotFrame, PlotMargin, PolarFrame } from './PlotFrame.js'

/** Turns x around a centre, and y out from it. */
export interface PolarProjection {
  /** Where the x view starts, clockwise from the top. Default: 0. */
  startDegrees?: number
  /** How far the whole x view turns: 180 for a half circle, negative for anticlockwise. Default: 360. */
  sweepDegrees?: number
  /** The hole in the middle, as a fraction of the radius. Default: 0. */
  innerRadius?: number
}

const RADIANS_PER_DEGREE = Math.PI / 180
/** Margins grow in steps, so that a label one digit longer does not move the plot. */
const MARGIN_STEP = 8
const SMALLEST_AREA = 1

/** The area as edges, in pixels from the plot's top left. */
type PlotArea = Pick<PlotFrame, 'left' | 'top' | 'right' | 'bottom'>

/**
 * Raises `margin` to what was measured, in steps. Returns whether it grew. @internal
 * @example
 *
 * @internal
 */
export const growMargin = (margin: PlotMargin, measured: Readonly<PlotMargin>): boolean => {
  let grew = false

  for (const edge of ['top', 'right', 'bottom', 'left'] as const) {
    const needed = Math.ceil(measured[edge] / MARGIN_STEP) * MARGIN_STEP

    if (needed <= margin[edge]) continue

    margin[edge] = needed
    grew = true
  }

  return grew
}

/** How long the whole of a view is on its scale's straight line. */
const readSpan = ({ domain, scale }: AxisView): number => Math.abs(scale.forward(domain[1]) - scale.forward(domain[0]))

/**
 * What is left of a plot inside its margin, narrowed around its middle when a unit of y must be `aspect` units of x long. @internal
 * @example
 *
 * @internal
 */
export const placeArea = (
  size: { width: number; height: number },
  margin: Readonly<PlotMargin>,
  shape: { x: AxisView; y: AxisView; aspect: number | undefined },
): PlotArea => {
  const { left, top } = margin
  const width = Math.max(SMALLEST_AREA, size.width - left - margin.right)
  const height = Math.max(SMALLEST_AREA, size.height - top - margin.bottom)

  if (shape.aspect === undefined) return { left, top, right: left + width, bottom: top + height }

  const ratio = readSpan(shape.x) / (readSpan(shape.y) * shape.aspect)
  const usedWidth = Math.min(width, height * ratio)
  const usedHeight = usedWidth / ratio
  const inset = (width - usedWidth) / 2
  const drop = (height - usedHeight) / 2

  return { left: left + inset, top: top + drop, right: left + inset + usedWidth, bottom: top + drop + usedHeight }
}

/**
 * The largest circle in an area. @internal
 * @example
 *
 * @internal
 */
export const placeCircle = ({ left, top, right, bottom }: PlotArea, projection: PolarProjection): PolarFrame => {
  const { startDegrees = 0, sweepDegrees = 360, innerRadius = 0 } = projection
  const outerRadius = Math.min(right - left, bottom - top) / 2

  return {
    centerX: (left + right) / 2,
    centerY: (top + bottom) / 2,
    innerRadius: innerRadius * outerRadius,
    outerRadius,
    // Angles on screen start at the right
    startRadians: (startDegrees - 90) * RADIANS_PER_DEGREE,
    sweepRadians: sweepDegrees * RADIANS_PER_DEGREE,
  }
}
