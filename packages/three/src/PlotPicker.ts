import type { PartPicker, PickedParts } from '@plotkit/core'

import type { Plot } from './Plot.js'
import type { PlotHit } from './PlotPoint.js'

/**
 * Finds what a plot draws at places given from the canvas' top left, for interactions.
 *
 * @internal
 */
export class PlotPicker implements PartPicker {
  protected readonly plot: Plot
  protected readonly left: number
  protected readonly top: number

  constructor(plot: Plot, left: number, top: number) {
    this.plot = plot
    this.left = left
    this.top = top
  }

  findAt(xPixels: number, yPixels: number): PlotHit | null {
    return this.plot.fromPixels(xPixels - this.left, yPixels - this.top).hit
  }

  findInside(outline: readonly number[]): readonly PickedParts[] {
    return this.plot.findInside(this.move(outline))
  }

  showOutline(outline: readonly number[] | null, stroke?: string): void {
    this.plot.showOutline(outline === null ? null : this.move(outline), stroke)
  }

  protected move(outline: readonly number[]): number[] {
    return outline.map((place, i) => place - (i % 2 === 0 ? this.left : this.top))
  }
}
