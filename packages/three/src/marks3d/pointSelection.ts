import type { BoxShapeOptions, Domain, PointSeries } from '@plotkit/core'

import type { ValueSource } from '../marks/SampleValues.js'
import type { PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'

/**
 * What points are filtered by when no list of numbers is given.
 *
 * @internal
 */
export class PointHeights implements ValueSource {
  readonly hasValues = true

  readonly series: PointSeries

  constructor(series: PointSeries) {
    this.series = series
  }

  get firstIndex(): number {
    return this.series.firstIndex
  }

  get length(): number {
    return this.series.length
  }

  getValue(index: number): number {
    return this.series.z[this.series.getSlot(index)]!
  }

  readValueRange(): Domain | null {
    return this.series.readRange('z')
  }
}

/** Large enough for any view, and safe in a shader, where infinity is not. */
const FAR = 1e30

/**
 * Has what is in a box of data stand out: as places in the box of the plot, for a shader.
 * @example
 *
 * @internal
 */
export const applySelectedBox = (mesh: PlotMesh3D, frame: PlotFrame3D, box: BoxShapeOptions | null): void => {
  mesh.selectedLow.setW(box === null ? 0 : 1)
  if (box === null) return

  for (const axis of ['x', 'y', 'z'] as const) {
    const fractions = box[axis]?.map(value => frame[axis].toFraction(value)) ?? []

    mesh.selectedLow[axis] = Math.max(-FAR, fractions.length === 0 ? -FAR : Math.min(...fractions))
    mesh.selectedHigh[axis] = Math.min(FAR, fractions.length === 0 ? FAR : Math.max(...fractions))
  }
}
