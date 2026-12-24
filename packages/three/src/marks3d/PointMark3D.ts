import { type PointData, type PointSeries, toPointSeries } from '@plotkit/core'

import type { MarkExtent, MarkOptions, Subscribable } from '../marks/Mark.js'
import type { PixelOutline } from '../marks/PixelOutline.js'
import type { PlotFrame } from '../PlotFrame.js'
import { findPointsInside } from './findPointsInside.js'
import { isFrame3D, Mark3D } from './Mark3D.js'
import { PointPositions } from './PointPositions.js'
import { type ReadableParts, readPoints } from '../marks/readableParts.js'

/**
 * What marks of points in space share: the series, what it reaches, and how it was written.
 *
 * @internal
 */
export abstract class PointMark3D<Options extends MarkOptions & { data: PointData }> extends Mark3D<Options> {
  protected readonly positions = new PointPositions()

  /** The points drawn. */
  get series(): PointSeries {
    return toPointSeries(this.options.data)
  }

  override readExtent(): MarkExtent {
    const { series } = this

    return { x: series.readRange('x'), y: series.readRange('y'), z: series.readRange('z'), xPadding: 0.05, yPadding: 0.05 }
  }

  override readParts(): ReadableParts {
    return readPoints(this.series)
  }

  override findInside(outline: PixelOutline, frame: PlotFrame): readonly number[] {
    return isFrame3D(frame) ? findPointsInside(this.series, outline, frame, index => this.isLeftOut(index)) : []
  }

  /** Whether a point is not drawn, whatever the view. */
  protected isLeftOut(_index: number): boolean {
    return false
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series]
  }
}
