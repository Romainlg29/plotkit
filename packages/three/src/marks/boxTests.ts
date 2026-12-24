import type { SampleSeries } from '@plotkit/core'

import type { PlotFrame3D } from '../PlotFrame.js'
import type { MarkPlacement } from './findInside.js'

/** Whether anything in a box of data may show in a part of the screen: what the `findCandidates` of a series asks. */
type BoxTest = Parameters<SampleSeries['findCandidates']>[0]

/** A part of the screen, in pixels from the plot's top left. */
interface PixelRectangle {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

/**
 * For boxes of samples in a cartesian plot. A value that its scale has no place for gives a NaN, which is ruled out nowhere.
 *
 * @internal
 */
export const createFlatTest = ({ frame, x, y }: MarkPlacement, { left, right, top, bottom }: PixelRectangle): BoxTest => {
  const [width, height] = [frame.right - frame.left, frame.bottom - frame.top]

  return (boxes, offset) => {
    const first = frame.left + x.toFraction(boxes[offset]!) * width
    const last = frame.left + x.toFraction(boxes[offset + 3]!) * width
    const low = frame.bottom - y.toFraction(boxes[offset + 1]!) * height
    const high = frame.bottom - y.toFraction(boxes[offset + 4]!) * height

    return !(Math.max(first, last) < left || Math.min(first, last) > right || Math.max(low, high) < top || Math.min(low, high) > bottom)
  }
}

/** Where the box looked at starts and ends along each axis, as fractions of the view. */
const edges = new Float64Array(6)

/**
 * For boxes of points in a 3D plot: by the corners of the part that is between its walls, where they show.
 *
 * @internal
 */
export const createSpaceTest = ({ x, y, z, space }: PlotFrame3D, { left, right, top, bottom }: PixelRectangle): BoxTest => {
  const views = [x, y, z] as const
  const { elements } = space.matrix

  return (boxes, offset) => {
    for (let axis = 0; axis < 3; axis++) {
      const view = views[axis]!
      const first = view.toFraction(boxes[offset + axis]!)
      const last = view.toFraction(boxes[offset + 3 + axis]!)

      if (Math.max(first, last) < 0 || Math.min(first, last) > 1) return false

      edges[axis * 2] = Math.min(1, Math.max(0, first))
      edges[axis * 2 + 1] = Math.min(1, Math.max(0, last))
    }

    let [lowX, highX, lowY, highY] = [Infinity, -Infinity, Infinity, -Infinity]

    for (let corner = 0; corner < 8; corner++) {
      const across = edges[corner & 1]!
      const away = edges[2 + ((corner >> 1) & 1)]!
      const up = edges[4 + (corner >> 2)]!
      const weight = elements[3]! * across + elements[7]! * away + elements[11]! * up + elements[15]!
      const xPixels = (elements[0]! * across + elements[4]! * away + elements[8]! * up + elements[12]!) / weight
      const yPixels = (elements[1]! * across + elements[5]! * away + elements[9]! * up + elements[13]!) / weight

      lowX = Math.min(lowX, xPixels)
      highX = Math.max(highX, xPixels)
      lowY = Math.min(lowY, yPixels)
      highY = Math.max(highY, yPixels)
    }

    return !(highX < left || lowX > right || highY < top || lowY > bottom)
  }
}
