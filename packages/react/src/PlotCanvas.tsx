import { PlotCanvas as PlotCanvasInstance, type PlotCanvasOptions } from '@plotkit/three'
import { type CSSProperties, type ReactNode, type Ref, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react'

import { PlotCanvasContext } from './contexts.js'
import { useInstance } from './useInstance.js'

/** The props of `<PlotCanvas>`. */
export interface PlotCanvasProps extends Omit<PlotCanvasOptions, 'container'> {
  /** Plots, and any HTML to lay over them. */
  children?: ReactNode
  className?: string
  /** The canvas fills its parent; give another size here or with a class. */
  style?: CSSProperties
  /** The instance, for `toBlob`, `toSvg` and `backend`. */
  ref?: Ref<PlotCanvasInstance>
}

const FILL: CSSProperties = { position: 'relative', width: '100%', height: '100%' }

/**
 * A canvas for `<Plot>`s. It takes the size, colour and font of its place on the page, and shares one GPU device with every
 * other: use one per chart.
 *
 * @example
 * ```tsx
 * import { Axis, Grid, Line, Plot, PlotCanvas } from '@plotkit/react'
 * const Chart = ({ values }: { values: Float32Array }) => (
 *   <PlotCanvas label="Load over a day" style={{ height: 300 }}>
 *     <Plot x={[0, values.length - 1]} y={[0, 100]}>
 *       <Grid />
 *       <Line data={values} stroke="#38bdf8" />
 *       <Axis edge="bottom" />
 *       <Axis edge="left" />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const PlotCanvas = ({ children, className, style, ref, label, backend, maximumPixelRatio }: PlotCanvasProps): ReactNode => {
  const container = useRef<HTMLDivElement>(null)
  const canvas = useInstance(
    () =>
      new PlotCanvasInstance({
        ...(label === undefined ? {} : { label }),
        ...(backend === undefined ? {} : { backend }),
        ...(maximumPixelRatio === undefined ? {} : { maximumPixelRatio }),
      }),
    [backend, maximumPixelRatio],
  )
  const box = useMemo(() => ({ ...FILL, ...style }), [style])

  useImperativeHandle(ref, () => canvas, [canvas])
  useLayoutEffect(() => canvas.setLabel(label), [canvas, label])
  useLayoutEffect(() => {
    if (container.current !== null) canvas.attach(container.current)

    return () => canvas.detach()
  }, [canvas])

  return (
    <div ref={container} className={className} style={box}>
      <PlotCanvasContext value={canvas}>{children}</PlotCanvasContext>
    </div>
  )
}
