import type { Interaction } from '@plotkit/core'
import type { Object3D } from 'three'

import { Plot, type PlotOptions } from './Plot.js'
import { PlotCanvas, type PlotCanvasOptions } from './PlotCanvas.js'

const dropUndefined = (options: { [Name in keyof PlotCanvasOptions]: PlotCanvasOptions[Name] | undefined }): PlotCanvasOptions =>
  Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined))

/**
 * What charts share: a canvas, and the one plot on it.
 *
 * @internal
 */
export abstract class SinglePlotChart<PlotType extends Plot, Options extends PlotCanvasOptions> {
  readonly canvas: PlotCanvas
  readonly plot: PlotType

  constructor(plot: PlotType, { container, label, maximumPixelRatio, backend }: PlotCanvasOptions) {
    this.plot = plot
    this.canvas = new PlotCanvas(dropUndefined({ container, label, maximumPixelRatio, backend }))
    this.canvas.add(plot)
  }

  /** Adds marks, which paint in this order, and interactions. */
  add(...parts: (Object3D | Interaction)[]): this {
    this.plot.add(...parts)

    return this
  }

  /** Takes marks and interactions off, without disposing them. */
  remove(...parts: (Object3D | Interaction)[]): this {
    this.plot.remove(...parts)

    return this
  }

  /** Changes some options of the plot and keeps the others. */
  setOptions(options: Partial<Omit<Options, keyof PlotCanvasOptions>>): void {
    this.plot.setOptions(options as Partial<PlotOptions>)
  }

  /** Takes the chart off the page and frees what it holds. */
  dispose(): void {
    this.canvas.dispose()
  }
}

/** The options of a `Chart`: those of its plot and of its canvas. */
export interface ChartOptions extends Omit<PlotOptions, 'region'>, PlotCanvasOptions {}

/**
 * A canvas with one plot: the short way to a chart. Its axes fit what the marks draw, unless you give `x` or `y`. For several
 * plots on one canvas, make a `PlotCanvas` and the `Plot`s yourself.
 *
 * @example
 * ```ts
 * import { AxesMark, Chart, LineMark } from '@plotkit/three'
 * const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')!, label: 'Load over a day' })
 * chart.add(new AxesMark({ x: 'Time (h)', y: 'Load (kW)' }), new LineMark({ data: [2, 8, 3, 9], stroke: '#38bdf8' }))
 * // When the chart goes away
 * chart.dispose()
 * ```
 */
export class Chart extends SinglePlotChart<Plot, ChartOptions> {
  constructor(options: ChartOptions = {}) {
    super(new Plot(options), options)
  }
}
