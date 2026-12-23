import {
  Anchor as AnchorInstance,
  type AnchorOptions,
  Legend as LegendInstance,
  type LegendOptions,
  Tooltip as TooltipInstance,
  type Overlay,
} from '@plotkit/three'
import { type CSSProperties, type ReactNode, type Ref, type RefObject, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react'

import { usePlot, usePlotCanvas } from './contexts.js'
import { useInstance } from './useInstance.js'
import { useOptions } from './useOptions.js'

const BASE: CSSProperties = { position: 'absolute', left: 0, top: 0, visibility: 'hidden', willChange: 'transform' }

/** Gives an overlay the element React made for it, and keeps it on the plot around the component. */
const useOverlay = <Instance extends Overlay>(overlay: Instance, ref: Ref<Instance> | undefined): RefObject<HTMLDivElement | null> => {
  const plot = usePlot()
  const element = useRef<HTMLDivElement>(null)

  // It stands on a page: this says so in a scene
  usePlotCanvas()
  useImperativeHandle(ref, () => overlay, [overlay])
  useLayoutEffect(() => {
    if (element.current === null) return

    overlay.setOptions({ element: element.current })
    plot.add(overlay)

    return () => {
      plot.remove(overlay)
    }
  }, [plot, overlay])

  return element
}

/** The props of `<Anchor>`. */
export interface AnchorProps extends Pick<AnchorOptions, 'x' | 'y' | 'z'> {
  children?: ReactNode
  className?: string
  style?: CSSProperties
  /** The `Anchor` of `@plotkit/three`. */
  ref?: Ref<AnchorInstance>
}

/**
 * HTML at a value of the plot, such as a button or a rich label. It follows pan and zoom without rendering again, and hides
 * outside the plot's area. For plain text in numbers, `<Labels>` is faster.
 *
 * @example
 * ```tsx
 * import { Anchor, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Anchor x={4} y={9}><button type="button">Details</button></Anchor>
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Anchor = ({ children, className, style, ref, ...options }: AnchorProps): ReactNode => {
  const anchor = useInstance(() => new AnchorInstance(options), [])
  const element = useOverlay(anchor, ref)
  const box = useMemo(() => ({ ...BASE, ...style }), [style])

  useOptions(anchor, options)

  return (
    <div ref={element} className={className} style={box}>
      {children}
    </div>
  )
}

/** The props of `<Tooltip>`. */
export interface TooltipProps extends Pick<AnchorProps, 'children' | 'className' | 'style'> {
  /** The `Tooltip` of `@plotkit/three`. */
  ref?: Ref<TooltipInstance>
}

/**
 * HTML that follows the pointer over the plot, and hides when it leaves. Read the values in a component inside it with
 * `useCursorValue`, so that only that one renders again.
 *
 * @example
 * ```tsx
 * import { Line, Plot, PlotCanvas, Tooltip, useCursorValue } from '@plotkit/react'
 * const Value = () => <>{useCursorValue()?.y.toFixed(2)}</>
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 3]} y={[0, 10]}>
 *       <Line data={[2, 8, 3, 9]} />
 *       <Tooltip className="tooltip"><Value /></Tooltip>
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Tooltip = ({ children, className, style, ref }: TooltipProps): ReactNode => {
  const tooltip = useInstance(() => new TooltipInstance(), [])
  const element = useOverlay(tooltip, ref)
  const box = useMemo(() => ({ ...BASE, pointerEvents: 'none' as const, ...style }), [style])

  return (
    <div ref={element} className={className} style={box}>
      {children}
    </div>
  )
}

/** The props of `<Legend>`. */
export interface LegendProps extends Pick<LegendOptions, 'place' | 'entries' | 'interactive'>, Pick<AnchorProps, 'className' | 'style'> {
  /** The `Legend` of `@plotkit/three`. */
  ref?: Ref<LegendInstance>
}

/**
 * The names of the marks around it beside their colours. A click on one hides its marks, and pointing at it fades the others. Give
 * marks a `name` to have them listed.
 *
 * @example
 * ```tsx
 * import { Axes, Chart, Legend, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Axes />
 *     <Line name="North" data={[2, 8, 3, 9]} stroke="teal" />
 *     <Line name="South" data={[4, 1, 6, 5]} stroke="tomato" />
 *     <Legend />
 *   </Chart>
 * )
 * ```
 */
export const Legend = ({ className, style, ref, ...options }: LegendProps): ReactNode => {
  const legend = useInstance(() => new LegendInstance(options), [])
  const element = useOverlay(legend, ref)
  const box = useMemo(() => ({ ...BASE, ...style }), [style])

  useOptions(legend, options)

  return <div ref={element} className={className} style={box} />
}
