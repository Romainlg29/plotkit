import { SinglePlotChart } from './Chart.js'
import { Plot3D, type Plot3DOptions } from './Plot3D.js'
import type { PlotCanvasOptions } from './PlotCanvas.js'

/** The options of a `Chart3D`: those of its plot and of its canvas. */
export interface Chart3DOptions extends Omit<Plot3DOptions, 'region'>, PlotCanvasOptions {}

/**
 * A canvas with one 3D plot: the short way to a chart in space. Its axes fit what the marks draw, unless you give `x`, `y` or `z`.
 *
 * @example
 * ```ts
 * import { GridData } from '@plotkit/core'
 * import { Axes3DMark, Chart3D, SurfaceMark } from '@plotkit/three'
 * const chart = new Chart3D({ container: document.querySelector<HTMLElement>('#chart')!, label: 'Heights' })
 * chart.add(new Axes3DMark(), new SurfaceMark({ data: new GridData({ columns: 3, rows: 2, values: [1, 2, 1, 3, 5, 2] }) }))
 * // When the chart goes away
 * chart.dispose()
 * ```
 */
export class Chart3D extends SinglePlotChart<Plot3D, Chart3DOptions> {
  constructor(options: Chart3DOptions = {}) {
    super(new Plot3D(options), options)
  }
}
