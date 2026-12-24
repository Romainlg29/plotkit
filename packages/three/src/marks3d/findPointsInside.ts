import type { AxisView, PointSeries } from '@plotkit/core'

import { createSpaceTest } from '../marks/boxTests.js'
import type { PixelOutline } from '../marks/PixelOutline.js'
import type { PlotFrame3D } from '../PlotFrame.js'

/** A NaN is not. @hot */
const isBetweenWalls = (across: number, away: number, up: number): boolean => across >= 0 && across <= 1 && away >= 0 && away <= 1 && up >= 0 && up <= 1

/**
 * The points of a series that show inside an outline, at any depth: of them there can be millions, so it makes nothing for each.
 *
 * @internal
 */
export const findPointsInside = (
  series: PointSeries,
  outline: PixelOutline,
  frame: PlotFrame3D,
  isLeftOut: (index: number) => boolean = () => false,
): number[] => {
  const { elements } = frame.space.matrix
  const { firstIndex } = series
  const [x, y, z] = [readPlacement(frame.x), readPlacement(frame.y), readPlacement(frame.z)]
  const candidates = series.findCandidates(createSpaceTest(frame, outline))
  const count = candidates?.length ?? series.length
  const found: number[] = []

  for (let i = 0; i < count; i++) {
    const index = candidates === null ? firstIndex + i : candidates[i]!
    const slot = series.getSlot(index)
    const across = (x.scale.forward(series.x[slot]!) - x.start) * x.perPosition
    const away = (y.scale.forward(series.y[slot]!) - y.start) * y.perPosition
    const up = (z.scale.forward(series.z[slot]!) - z.start) * z.perPosition

    if (!isBetweenWalls(across, away, up)) continue

    const weight = elements[3]! * across + elements[7]! * away + elements[11]! * up + elements[15]!
    const xPixels = (elements[0]! * across + elements[4]! * away + elements[8]! * up + elements[12]!) / weight
    const yPixels = (elements[1]! * across + elements[5]! * away + elements[9]! * up + elements[13]!) / weight

    if (outline.contains(xPixels, yPixels) && !isLeftOut(index)) found.push(index)
  }

  return candidates === null ? found : found.sort((first, second) => first - second)
}

/** What a view's `toFraction` works out again for each value. */
const readPlacement = ({ scale, startPosition, endPosition }: AxisView) => ({ scale, start: startPosition, perPosition: 1 / (endPosition - startPosition) })
