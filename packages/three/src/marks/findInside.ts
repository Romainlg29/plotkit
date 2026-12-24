import type { AxisView, SampleSeries } from '@plotkit/core'

import type { PlotFrame, PlotFrame3D } from '../PlotFrame.js'
import { createFlatTest } from './boxTests.js'
import { placeFraction } from './framePosition.js'
import type { PixelOutline } from './PixelOutline.js'
import type { ReadableParts } from './readableParts.js'

/** Where a mark is drawn: its views, and those of the plot for the ones it leaves out. */
export interface MarkPlacement {
  readonly frame: PlotFrame
  readonly x: AxisView
  readonly y: AxisView
}

const isShown = (fraction: number): boolean => fraction >= 0 && fraction <= 1

const isFrame3D = (frame: PlotFrame): frame is PlotFrame3D => 'space' in frame

/**
 * The parts of a mark that are inside an outline, and in the area of the plot.
 *
 * @internal
 */
export const findPartsInside = ({ first, end, readPart }: ReadableParts, outline: PixelOutline, { frame, x, y }: MarkPlacement): number[] => {
  const found: number[] = []

  for (let index = first; index < end; index++) {
    const part = readPart(index)

    if (part === null) continue

    const [across, up] = [x.toFraction(part.x), y.toFraction(part.y)]
    const height = isFrame3D(frame) ? frame.z.toFraction(part.z ?? frame.z.start) : 0
    const [xPixels, yPixels] = isFrame3D(frame) ? frame.space.project(across, up, height) : placeFraction(frame, across, up)

    if (outline.contains(xPixels, yPixels) && isShown(across) && isShown(up) && isShown(height)) found.push(index)
  }

  return found
}

/**
 * The same for the samples of a series, of which there can be millions: it makes nothing for each.
 *
 * @internal
 */
export const findSamplesInside = (
  series: SampleSeries,
  outline: PixelOutline,
  { frame, x, y }: MarkPlacement,
  isLeftOut: (index: number) => boolean = () => false,
): number[] => {
  const found: number[] = []

  if (frame.polar !== null) {
    return findPartsInside(
      { first: series.firstIndex, end: series.endIndex, readPart: i => (isLeftOut(i) ? null : { x: series.getX(i), y: series.getY(i) }) },
      outline,
      { frame, x, y },
    )
  }

  const [from, to] = findColumn(series, x, frame, [outline.left, outline.right])
  const [width, height] = [frame.right - frame.left, frame.bottom - frame.top]

  const candidates = series.findCandidates(createFlatTest({ frame, x, y }, outline))
  const count = candidates?.length ?? to - from

  for (let i = 0; i < count; i++) {
    const index = candidates === null ? from + i : candidates[i]!
    const across = x.toFraction(series.getX(index))
    const up = y.toFraction(series.getY(index))

    if (isShown(across) && isShown(up) && outline.contains(frame.left + across * width, frame.bottom - up * height) && !isLeftOut(index)) found.push(index)
  }

  return candidates === null ? found : found.sort((first, second) => first - second)
}

/**
 * The samples whose x is between two places of a cartesian plot, and one more on each side: all of them when they are in no order.
 *
 * @internal
 */
export const findColumn = (
  series: SampleSeries,
  view: AxisView,
  { left, right, polar }: PlotFrame,
  edges: readonly [first: number, last: number],
): readonly [from: number, to: number] => {
  if (!series.sorted || polar !== null) return [series.firstIndex, series.endIndex]

  const [first, last] = edges.map(pixels => view.fromFraction((pixels - left) / (right - left))) as [number, number]

  return [Math.max(series.firstIndex, series.findIndexAt(Math.min(first, last)) - 1), Math.min(series.endIndex, series.findIndexAt(Math.max(first, last)) + 1)]
}
