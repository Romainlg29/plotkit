import { type PlotCanvas as PlotCanvasInstance, Plot3D as Plot3DInstance, type Plot3DOptions } from '@plotkit/three'
import type { ReactNode, Ref } from 'react'

import { PlotContext } from './contexts.js'
import { PlotCanvas, type PlotCanvasProps } from './PlotCanvas.js'
import { useCanvasPlot } from './useCanvasPlot.js'
import type { PlotPointerProps } from './usePlotInstance.js'

/** The props of `<Plot3D>`. */
export interface Plot3DProps extends Plot3DOptions, PlotPointerProps {
  /** Marks made for space, interactions, and any HTML that reads the plot. */
  children?: ReactNode
  /** The `Plot3D` of `@plotkit/three`. */
  ref?: Ref<Plot3DInstance>
}

const create = (options: Plot3DOptions): Plot3DInstance => new Plot3DInstance(options)

/**
 * Marks in space, on the `<PlotCanvas>` around it, beside flat plots if you like. Dragging turns it, the right button moves it, the
 * wheel zooms.
 *
 * @example
 * ```tsx
 * import { Axes3D, Plot3D, PlotCanvas, Scatter3D, useOrbitView } from '@plotkit/react'
 * const Pair = ({ first, second }: { first: [number, number, number][]; second: [number, number, number][] }) => {
 *   // One orbit for both: they turn together
 *   const orbit = useOrbitView()
 *   return (
 *     <PlotCanvas>
 *       <Plot3D orbit={orbit} region={{ width: 0.5 }}><Axes3D /><Scatter3D data={first} /></Plot3D>
 *       <Plot3D orbit={orbit} region={{ left: 0.5 }}><Axes3D /><Scatter3D data={second} /></Plot3D>
 *     </PlotCanvas>
 *   )
 * }
 * ```
 */
export const Plot3D = ({ children, ref, onPointerDown, onPointerMove, onPointerUp, onClick, ...options }: Plot3DProps): ReactNode => {
  const plot = useCanvasPlot(create, options, { onPointerDown, onPointerMove, onPointerUp, onClick, ref })

  return <PlotContext value={plot}>{children}</PlotContext>
}

/** The props of `<Chart3D>`: those of its plot and of its canvas. `ref` is the `Plot3D` of `@plotkit/three`. */
export interface Chart3DProps extends Omit<Plot3DProps, 'region'>, Omit<PlotCanvasProps, 'children' | 'ref'> {
  /** The canvas, for `toBlob` and `toSvg`: `ref` is the plot. */
  canvasRef?: Ref<PlotCanvasInstance>
}

/**
 * A canvas with one 3D plot: the short way to a chart in space. Its axes fit what the marks draw, unless you give `x`, `y` or `z`.
 *
 * @example
 * ```tsx
 * import { GridData, viridis } from '@plotkit/core'
 * import { Axes3D, Chart3D, Surface } from '@plotkit/react'
 * const heights = new GridData({ columns: 3, rows: 2, values: [1, 2, 1, 3, 5, 2] })
 * const chart = (
 *   <Chart3D label="Heights" style={{ height: 400 }}>
 *     <Axes3D x="East" y="North" z="Height (m)" />
 *     <Surface data={heights} ramp={viridis} />
 *   </Chart3D>
 * )
 * ```
 */
export const Chart3D = ({ className, style, label, backend, maximumPixelRatio, canvasRef, ...plot }: Chart3DProps): ReactNode => (
  <PlotCanvas className={className} style={style} label={label} backend={backend} maximumPixelRatio={maximumPixelRatio} ref={canvasRef}>
    <Plot3D {...plot} />
  </PlotCanvas>
)
