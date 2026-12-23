import { SeriesWindow, toSampleSeries, type SampleData, type SampleSeries } from '@plotkit/core'

import { applyFrame } from '../nodes/applyFrame.js'
import type { PlotFrame } from '../PlotFrame.js'
import { readDevicePixels } from './frameSize.js'
import { Mark, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { StrokeMesh, type StrokeStyle } from './StrokeMesh.js'

/** The options of a `LineMark`. */
export interface LineMarkOptions extends ViewedMarkOptions, StrokeStyle {
  /** The samples. Arrays are read in place; a NaN breaks the line. */
  data: SampleData
  /** Joins the last sample to the first, for an outline. Default: false. */
  closed?: boolean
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
export class LineMark extends Mark<LineMarkOptions> {
  protected readonly mesh = new StrokeMesh()
  protected readonly window = new SeriesWindow()
  protected isClosed = false

  constructor(options: LineMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  /** The samples drawn. */
  get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  override update(frame: PlotFrame): void {
    const { options, mesh, window } = this
    const { x = frame.x, y = frame.y, closed = false } = options
    const isRewritten = window.update({ series: this.series, x, y, pixels: readDevicePixels(frame), keepsAll: closed })

    if (isRewritten || closed !== this.isClosed) mesh.writeLine(window.points, window.count, closed)

    this.isClosed = closed
    mesh.setStyle(options, frame)
    applyFrame(mesh, frame, { x, y, originX: window.originX, originY: window.originY })
    if (options.dash !== undefined) mesh.writeDistances()
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series, this.options.x, this.options.y]
  }
}
