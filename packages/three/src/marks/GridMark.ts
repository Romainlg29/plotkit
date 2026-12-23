import type { AxisView } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { readTicks, readTurnTicks } from './axisTicks.js'
import { addArc, isFullTurn, placeFraction, snapToPixel } from './framePosition.js'
import { Mark, type MarkOptions, type Subscribable } from './Mark.js'
import { StrokeMesh, type StrokeStyle } from './StrokeMesh.js'

/** The options of a `GridMark`. */
export interface GridMarkOptions extends MarkOptions, StrokeStyle {
  /** Which values have a line. Default: `'both'`. */
  lines?: 'both' | 'x' | 'y'
  /** About how many lines cross the x axis. Default: from the plot's width; 12 around a polar plot. */
  xTicks?: number
  /** About how many lines cross the y axis. Default: from the plot's height. */
  yTicks?: number
  /** Default: the plot's x view. */
  xView?: AxisView
  /** Default: the plot's y view. */
  yView?: AxisView
}

/**
 * Lines at round values of the axes, behind the data. In a polar plot they are circles, and spokes that divide the turn evenly.
 *
 * @example
 * ```ts
 * import { GridMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 10], y: [0, 10] })
 * plot.add(new GridMark({ lines: 'y', opacity: 0.2 }))
 * ```
 */
export class GridMark extends Mark<GridMarkOptions> {
  protected readonly mesh = new StrokeMesh()

  constructor(options: GridMarkOptions = {}) {
    super(options)
    this.add(this.mesh)
  }

  override update(frame: PlotFrame): void {
    const { lines = 'both', opacity = 0.14, width = 1 } = this.options
    const ends: number[] = []

    if (frame.polar === null) this.addStraightLines(ends, frame, lines)
    else this.addPolarLines(ends, frame, lines)

    this.mesh.drawPixelLines(ends, { ...this.options, opacity, width }, frame)
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.xView, this.options.yView]
  }

  protected addStraightLines(ends: number[], frame: PlotFrame, lines: 'both' | 'x' | 'y'): void {
    const { left, right, top, bottom, pixelRatio } = frame
    const { xView = frame.x, yView = frame.y, xTicks, yTicks } = this.options

    if (lines !== 'y') {
      for (const value of readTicks(xView, right - left, 'horizontal', xTicks).values) {
        const x = snapToPixel(placeFraction(frame, xView.toFraction(value), 0)[0], pixelRatio)

        ends.push(x, top, x, bottom)
      }
    }

    if (lines === 'x') return

    for (const value of readTicks(yView, bottom - top, 'vertical', yTicks).values) {
      const y = snapToPixel(placeFraction(frame, 0, yView.toFraction(value))[1], pixelRatio)

      ends.push(left, y, right, y)
    }
  }

  protected addPolarLines(ends: number[], frame: PlotFrame, lines: 'both' | 'x' | 'y'): void {
    const { polar } = frame
    const { xView = frame.x, yView = frame.y, xTicks, yTicks } = this.options

    if (polar === null) return

    if (lines !== 'y') {
      for (const across of readTurnTicks(xView, isFullTurn(polar), xTicks).fractions) {
        ends.push(...placeFraction(frame, across, 0), ...placeFraction(frame, across, 1))
      }
    }

    if (lines === 'x') return

    for (const value of readTicks(yView, polar.outerRadius - polar.innerRadius, 'vertical', yTicks).values) addArc(ends, frame, yView.toFraction(value))
  }
}
