import { Mark, type MarkOptions } from '../marks/Mark.js'
import type { PlotFrame, PlotFrame3D } from '../PlotFrame.js'

/** What a mark of a 3D plot has at a point of the screen. */
export interface MarkHit {
  readonly x: number
  readonly y: number
  readonly z: number
  /** The number of the sample or the cell, in the order of the data. */
  readonly index: number
  /** How near it is, as `frame.space.project` gives it: the plot takes the nearest hit of its marks. */
  readonly depth: number
}

/** @internal */
export const isFrame3D = (frame: PlotFrame): frame is PlotFrame3D => 'space' in frame

/**
 * Anything a `Plot3D` draws. Extend it for a mark of your own: build meshes in the constructor, and place them in `draw`, which
 * runs before a frame in which the views, the angle or the options changed. `@plotkit/three/nodes` has the parts.
 *
 * @example
 * ```ts
 * import { Mark3D, type PlotFrame3D } from '@plotkit/three'
 * class PeakLogger extends Mark3D {
 *   protected override draw({ x, y, z, space }: PlotFrame3D): void {
 *     console.log(space.project(x.toFraction(2), y.toFraction(5), z.toFraction(9)))
 *   }
 * }
 * const mark = new PeakLogger({})
 * ```
 */
export abstract class Mark3D<Options extends MarkOptions = MarkOptions> extends Mark<Options> {
  readonly isPlotMark3D = true

  /** Places what the mark draws for this frame. */
  protected abstract draw(frame: PlotFrame3D): void

  override update(frame: PlotFrame): void {
    if (!isFrame3D(frame)) throw new Error('plotkit: this mark draws in space. Put it in a Plot3D or a Chart3D (<Plot3D> or <Chart3D> in React).')

    this.draw(frame)
  }

  /** What of it is at a point, in pixels from the plot's top left, for tooltips and clicks. Default: nothing. */
  findHit(_xPixels: number, _yPixels: number, _frame: PlotFrame3D): MarkHit | null {
    return null
  }
}

/** @internal */
export const isMark3D = (object: object): object is Mark3D => (object as { isPlotMark3D?: boolean }).isPlotMark3D === true
