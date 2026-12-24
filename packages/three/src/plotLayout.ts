import type { AxisView } from '@plotkit/core'

import type { PlotFrame, PlotMargin, PolarFrame } from './PlotFrame.js'

/** Where a plot goes on its canvas, in fractions of it from the top left. */
export interface PlotRegion {
  left?: number
  top?: number
  width?: number
  height?: number
}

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

/**
 * The margin that the options of a plot ask for, with the automatic one where they leave it out.
 * @example
 *
 * @internal
 */
export const resolveMargin = (margin: 'auto' | number | Partial<PlotMargin> = 'auto', automatic: Readonly<PlotMargin>): Readonly<PlotMargin> => {
  if (margin === 'auto') return automatic

  if (typeof margin === 'number') return { top: margin, right: margin, bottom: margin, left: margin }

  return { ...automatic, ...margin }
}

/** A mark, or what else takes room around the area. */
interface MeasuredPart {
  measure(frame: PlotFrame, margin: PlotMargin): void
  measureOutside(frame: PlotFrame, margin: PlotMargin): void
  readonly visible: boolean
}

/**
 * The room that axes need around the area, then what stands outside of them.
 * @example
 *
 * @internal
 */
export const measureParts = (frame: PlotFrame, marks: readonly MeasuredPart[], overlays: Pick<MeasuredPart, 'measureOutside'>): PlotMargin => {
  const margin: PlotMargin = { top: 0, right: 0, bottom: 0, left: 0 }

  for (const mark of marks) mark.measure(frame, margin)

  for (const mark of marks) if (mark.visible) mark.measureOutside(frame, margin)

  overlays.measureOutside(frame, margin)

  return margin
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

/** The rectangle around the part of a circle of radius 1 that is swept, with its centre. */
const measureSweep = (startRadians: number, sweepRadians: number): PlotArea => {
  const first = Math.min(startRadians, startRadians + sweepRadians)
  const last = first + Math.min(Math.abs(sweepRadians), Math.PI * 2)
  const angles = [first, last]

  // The furthest points of an arc are its ends, or where it crosses an axis
  for (let turn = Math.ceil(first / (Math.PI / 2)); turn * (Math.PI / 2) <= last; turn++) angles.push(turn * (Math.PI / 2))

  const across = [0, ...angles.map(angle => Math.cos(angle))]
  const down = [0, ...angles.map(angle => Math.sin(angle))]

  return { left: Math.min(...across), right: Math.max(...across), top: Math.min(...down), bottom: Math.max(...down) }
}

/**
 * The largest circle whose swept part is in an area. @internal
 * @example
 *
 * @internal
 */
export const placeCircle = ({ left, top, right, bottom }: PlotArea, projection: PolarProjection): PolarFrame => {
  const { startDegrees = 0, sweepDegrees = 360, innerRadius = 0 } = projection
  // Angles on screen start at the right
  const startRadians = (startDegrees - 90) * RADIANS_PER_DEGREE
  const sweepRadians = sweepDegrees * RADIANS_PER_DEGREE
  const part = measureSweep(startRadians, sweepRadians)
  const outerRadius = Math.min((right - left) / (part.right - part.left), (bottom - top) / (part.bottom - part.top))

  return {
    centerX: (left + right - (part.left + part.right) * outerRadius) / 2,
    centerY: (top + bottom - (part.top + part.bottom) * outerRadius) / 2,
    innerRadius: innerRadius * outerRadius,
    outerRadius,
    startRadians,
    sweepRadians,
  }
}

/**
 * The other way: how far along the views a point of the plot is, from 0 at their start to 1 at their end.
 * @example
 *
 * @internal
 */
export const readFractions = (frame: PlotFrame, xPixels: number, yPixels: number): readonly [across: number, up: number] => {
  const { left, right, top, bottom, polar } = frame
  let across = (xPixels - left) / (right - left)
  let up = (bottom - yPixels) / (bottom - top)

  if (polar !== null) {
    const turn = Math.PI * 2 * Math.sign(polar.sweepRadians)
    const angle = Math.atan2(yPixels - polar.centerY, xPixels - polar.centerX) - polar.startRadians
    const distance = Math.sqrt((xPixels - polar.centerX) ** 2 + (yPixels - polar.centerY) ** 2)

    // From 0 to a full turn, in the direction of the sweep
    across = (((angle % turn) + turn) % turn) / polar.sweepRadians
    up = (distance - polar.innerRadius) / (polar.outerRadius - polar.innerRadius)
  }

  return [across, up]
}
