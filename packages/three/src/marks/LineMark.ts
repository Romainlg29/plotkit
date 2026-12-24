import { type SampleData, SeriesWindow } from '@plotkit/core'

import { applyFrame } from '../nodes/applyFrame.js'
import type { PlotFrame } from '../PlotFrame.js'
import { type Curve, CurvePoints } from './CurvePoints.js'
import { readDevicePixels } from './frameSize.js'
import { findNearestOnLine } from './findNearestOnLine.js'
import type { NearPart, PlotPlace, ViewedMarkOptions } from './Mark.js'
import type { MarkSwatch } from './markColors.js'
import { SeriesMark } from './SeriesMark.js'
import { StrokeMesh, type StrokeStyle } from './StrokeMesh.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `LineMark`. */
export interface LineMarkOptions extends ViewedMarkOptions, StrokeStyle, MovingMarkOptions {
  /** The samples. Arrays are read in place; a NaN breaks the line. */
  data: SampleData
  /** Joins the last sample to the first, for an outline. Default: false. */
  closed?: boolean
  /** `'step'` holds each value until the next, `'smooth'` rounds the corners without passing the samples. Default: `'linear'`. */
  curve?: Curve
}

/**
 * A line through samples. Panning and zooming move it on the GPU, and one with more samples than pixels is drawn from the
 * extremes of each pixel, so its cost depends on the screen and not on the data.
 *
 * @example
 * ```ts
 * import { LineMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 3], y: [0, 10] })
 * plot.add(new LineMark({ data: [2, 8, 3, 9], stroke: '#38bdf8', width: 2 }))
 * ```
 */
export class LineMark extends SeriesMark<LineMarkOptions> {
  protected readonly mesh = new StrokeMesh()
  protected readonly window = new SeriesWindow()
  protected readonly curvePoints = new CurvePoints()
  protected isStale = true

  constructor(options: LineMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<LineMarkOptions> {
    return { data: 'samples' }
  }

  override get swatch(): MarkSwatch {
    return { shape: 'line', color: this.options.stroke }
  }

  override findNear(place: PlotPlace, reach: number, frame: PlotFrame): NearPart | null {
    return findNearestOnLine(this.series, this.placeIn(frame), place, { reach, isStepped: this.options.curve === 'step' })
  }

  override update(frame: PlotFrame): void {
    const { options, mesh, window } = this
    const { xView: x = frame.x, yView: y = frame.y, closed = false, curve = 'linear' } = options
    const { series } = this
    const pixels = readDevicePixels(frame)

    if (window.update({ series, x, y, pixels, keepsAll: closed }) || this.isStale) {
      const drawn = { points: window.points, count: window.count, bases: null }
      const { points, count } = series.sorted ? this.curvePoints.bend(drawn, curve, pixels) : drawn

      mesh.writeLine(points, count, closed)
      this.isStale = false
    }

    mesh.setStyle(options, frame)
    applyFrame(mesh, frame, { x, y, originX: window.originX, originY: window.originY })
    if (options.dash !== undefined) mesh.writeDistances()
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected override optionsChanged(): void {
    this.isStale = true
  }
}
