import type { Plot as PlotInstance, PlotCanvas as PlotCanvasInstance } from '@plotkit/three'
import { createContext, use } from 'react'

/** The canvas around a component. */
export const PlotCanvasContext = createContext<PlotCanvasInstance | null>(null)

/** The plot around a component, on a canvas or in a scene. */
export const PlotContext = createContext<PlotInstance | null>(null)

/**
 * The plot around a component: its views, cursor and layout, and where to add marks of your own.
 *
 * @example
 * ```tsx
 * import { usePlot } from '@plotkit/react'
 * const ResetButton = () => {
 *   const plot = usePlot()
 *   return <button onClick={() => plot.x.reset()}>Reset</button>
 * }
 * ```
 */
export const usePlot = (): PlotInstance => {
  const plot = use(PlotContext)

  if (plot === null) throw new Error('usePlot() and every mark must sit inside <Plot> (or <ScenePlot> in a React Three Fiber scene).')

  return plot
}

/**
 * The canvas around a component, for instance to save its picture.
 *
 * @example
 * ```tsx
 * import { usePlotCanvas } from '@plotkit/react'
 * const SaveButton = () => {
 *   const canvas = usePlotCanvas()
 *   return <button onClick={() => void canvas.toBlob().then(blob => console.log(blob.size))}>Save</button>
 * }
 * ```
 */
export const usePlotCanvas = (): PlotCanvasInstance => {
  const canvas = use(PlotCanvasContext)

  if (canvas === null) {
    throw new Error('<Plot> and usePlotCanvas() must sit inside <PlotCanvas>. In a React Three Fiber scene, use <ScenePlot> from @plotkit/react/fiber.')
  }

  return canvas
}
