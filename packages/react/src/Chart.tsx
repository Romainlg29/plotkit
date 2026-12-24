import type { PlotCanvas as PlotCanvasInstance } from '@plotkit/three'
import type { ReactNode, Ref } from 'react'

import { Plot, type PlotProps } from './Plot.js'
import { PlotCanvas, type PlotCanvasProps } from './PlotCanvas.js'

/** The props of `<Chart>`: those of its plot and of its canvas. `ref` is the `Plot` of `@plotkit/three`. */
export interface ChartProps extends Omit<PlotProps, 'region'>, Omit<PlotCanvasProps, 'children' | 'ref'> {
  /** The canvas, for `toBlob` and `toSvg`: `ref` is the plot. */
  canvasRef?: Ref<PlotCanvasInstance>
}

/**
 * A canvas with one plot: the short way to a chart. Its axes fit what the marks draw, unless you give `x` or `y`. For several
 * plots on one canvas, use `<PlotCanvas>` and `<Plot>` themselves.
 *
 * @example
 * ```tsx
 * import { Axes, Chart, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart label="Load over a day" style={{ height: 300 }}>
 *     <Axes x="Time (h)" y="Load (kW)" />
 *     <Line data={[2, 8, 3, 9]} stroke="#38bdf8" />
 *   </Chart>
 * )
 * ```
 */
export const Chart = ({ className, style, label, backend, maximumPixelRatio, canvasRef, ...plot }: ChartProps): ReactNode => (
  <PlotCanvas className={className} style={style} label={label} backend={backend} maximumPixelRatio={maximumPixelRatio} ref={canvasRef}>
    <Plot {...plot} />
  </PlotCanvas>
)
