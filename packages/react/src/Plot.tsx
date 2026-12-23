import type { Plot as PlotInstance, PlotOptions } from '@plotkit/three'
import { type ReactNode, type Ref, useLayoutEffect } from 'react'

import { PlotContext, usePlotCanvas } from './contexts.js'
import { type PlotPointerProps, usePlotInstance } from './usePlotInstance.js'

/** The props of `<Plot>`. */
export interface PlotProps extends PlotOptions, PlotPointerProps {
  /** Marks, and any HTML that reads the plot. */
  children?: ReactNode
  /** The `Plot` of `@plotkit/three`. */
  ref?: Ref<PlotInstance>
}

/**
 * Marks over a pair of views, on the `<PlotCanvas>` around it. A new domain keeps the reader's zoom.
 *
 * @example
 * ```tsx
 * import { Axis, Line, Plot, PlotCanvas, useAxisView } from '@plotkit/react'
 * const Pair = ({ first, second }: { first: number[]; second: number[] }) => {
 *   // One view for both: they pan and zoom together
 *   const x = useAxisView({ domain: [0, first.length - 1] })
 *   return (
 *     <PlotCanvas>
 *       <Plot x={x} y={[0, 1]} region={{ height: 0.5 }}><Line data={first} /></Plot>
 *       <Plot x={x} y={[0, 1]} region={{ top: 0.5 }}><Line data={second} /><Axis edge="bottom" /></Plot>
 *     </PlotCanvas>
 *   )
 * }
 * ```
 */
export const Plot = ({ children, ref, onPointerDown, onPointerMove, onPointerUp, onClick, ...options }: PlotProps): ReactNode => {
  const canvas = usePlotCanvas()
  const plot = usePlotInstance(options, { onPointerDown, onPointerMove, onPointerUp, onClick }, ref)

  useLayoutEffect(() => {
    canvas.add(plot)

    return () => {
      canvas.remove(plot)
    }
  }, [canvas, plot])

  return <PlotContext value={plot}>{children}</PlotContext>
}
