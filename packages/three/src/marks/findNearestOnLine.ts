import type { SampleSeries } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { findColumn, type MarkPlacement } from './findInside.js'
import type { NearPart, PlotPlace } from './Mark.js'

/** The part of the line looked at: x and y of the sample before, then of this one, in pixels. */
const segment = new Float64Array(4)

/** Moves on to a sample, given as fractions of the views. @hot */
const moveTo = ({ polar, left, right, top, bottom }: PlotFrame, across: number, up: number): void => {
  segment[0] = segment[2]!
  segment[1] = segment[3]!
  if (polar === null) {
    segment[2] = left + across * (right - left)
    segment[3] = bottom - up * (bottom - top)

    return
  }

  const angle = polar.startRadians + across * polar.sweepRadians
  const radius = polar.innerRadius + up * (polar.outerRadius - polar.innerRadius)

  segment[2] = polar.centerX + Math.cos(angle) * radius
  segment[3] = polar.centerY + Math.sin(angle) * radius
}

/** How far a point is from a straight line that starts at another and goes some way, squared. @hot */
const measureFrom = (awayX: number, awayY: number, alongX: number, alongY: number): number => {
  const length = alongX * alongX + alongY * alongY
  const part = length === 0 ? 0 : Math.max(0, Math.min(1, (awayX * alongX + awayY * alongY) / length))

  return (awayX - alongX * part) ** 2 + (awayY - alongY * part) ** 2
}

/** How far a point is from the segment, squared; a NaN next to a gap. @hot */
const measureSegment = (x: number, y: number, isStepped: boolean): number => {
  const alongX = segment[2]! - segment[0]!
  const alongY = segment[3]! - segment[1]!
  const awayX = x - segment[0]!
  const awayY = y - segment[1]!

  if (!isStepped) return measureFrom(awayX, awayY, alongX, alongY)

  return Math.min(measureFrom(awayX, awayY, alongX, 0), measureFrom(awayX - alongX, awayY, 0, alongY))
}

/** How far a point is from an end of the segment, squared. @hot */
const measureEnd = (x: number, y: number, end: 0 | 2): number => (x - segment[end]!) ** 2 + (y - segment[end + 1]!) ** 2

/**
 * The sample of a line that is nearest to a point, where the line itself passes within `reach` pixels of it. A curve counts as straight
 * from sample to sample, which it stays close to; `isStepped` for one that holds each value until the next.
 * @example
 *
 * @internal
 */
export const findNearestOnLine = (
  series: SampleSeries,
  { frame, x, y }: MarkPlacement,
  { xPixels, yPixels }: PlotPlace,
  { reach, isStepped }: { reach: number; isStepped: boolean },
): NearPart | null => {
  const [from, to] = findColumn(series, x, frame, [xPixels - reach, xPixels + reach])
  let nearest = -1
  let shortest = reach * reach

  segment.fill(Number.NaN)
  for (let index = from; index < to; index++) {
    moveTo(frame, x.toFraction(series.getX(index)), y.toFraction(series.getY(index)))
    const toSample = measureEnd(xPixels, yPixels, 2)
    const toSegment = measureSegment(xPixels, yPixels, isStepped)

    // No comparison with a NaN is true: beside a gap a sample is a point, and in one it is nothing
    if (toSample <= shortest) {
      shortest = toSample
      nearest = index
    }

    if (toSegment <= shortest) {
      shortest = toSegment
      nearest = measureEnd(xPixels, yPixels, 0) < toSample ? index - 1 : index
    }
  }

  return nearest === -1 ? null : { index: nearest, distance: Math.sqrt(shortest) }
}
