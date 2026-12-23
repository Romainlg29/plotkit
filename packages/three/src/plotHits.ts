import type { PickedParts } from '@plotkit/core'

import type { Mark, PlotPlace } from './marks/Mark.js'
import { PixelOutline } from './marks/PixelOutline.js'
import type { PlotFrame } from './PlotFrame.js'
import type { PlotHit } from './PlotPoint.js'

/** How near the pointer must be to a line, in pixels: less over something else, which is then what the reader means. */
const LINE_REACH = 12
const LINE_REACH_OVER_OTHERS = 4

/** The same place in the values of a mark with views of its own. */
const placeIn = (mark: Mark, place: PlotPlace, frame: PlotFrame): PlotPlace => {
  const { x, y } = mark.views

  if (x === undefined && y === undefined) return place

  return {
    ...place,
    x: x === undefined ? place.x : x.fromFraction(frame.x.toFraction(place.x)),
    y: y === undefined ? place.y : y.fromFraction(frame.y.toFraction(place.y)),
  }
}

/**
 * What is at a point of a flat plot: the mark painted last of those that cover it, unless a line passes right there, or near it.
 *
 * @internal
 */
export const findFlatHit = (marks: readonly Mark[], place: PlotPlace, frame: PlotFrame): PlotHit | null => {
  const shown = marks.filter(mark => mark.visible).toSorted((first, second) => first.layer - second.layer)
  let solid: PlotHit | null = null
  let solidOrder = -1

  for (let order = shown.length - 1; order >= 0 && solid === null; order--) {
    const mark = shown[order]!
    const index = mark.findPart(placeIn(mark, place, frame))

    if (index === null) continue

    solid = { mark, index }
    solidOrder = order
  }

  let nearest = solid
  let reach = solid === null ? LINE_REACH : LINE_REACH_OVER_OTHERS

  // Of two lines as near, the one on top
  for (let order = shown.length - 1; order > solidOrder; order--) {
    const mark = shown[order]!
    const near = mark.findNear(place, reach, frame)

    if (near === null || (near.distance === reach && nearest !== solid)) continue

    nearest = { mark, index: near.index }
    reach = near.distance
  }

  return nearest
}

/**
 * What marks draw inside an outline, given as x and y of each corner in pixels from the plot's top left.
 *
 * @internal
 */
export const findPartsOf = (marks: readonly Mark[], corners: readonly number[], frame: PlotFrame): (PickedParts & { readonly mark: Mark })[] => {
  const outline = new PixelOutline(corners)

  return marks.flatMap(mark => {
    const indices = mark.visible ? mark.findInside(outline, frame) : []

    return indices.length === 0 ? [] : [{ mark, indices }]
  })
}
