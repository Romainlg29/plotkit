import { type CSSProperties, type ReactNode, useLayoutEffect, useMemo, useRef } from 'react'

import { usePlot, usePlotCanvas } from './contexts.js'

const BASE: CSSProperties = { position: 'absolute', left: 0, top: 0, visibility: 'hidden', willChange: 'transform' }

/** Moves an element with the plot, without rendering: `place` gives its point in pixels of the plot, or null to hide it. */
const usePlacement = (place: () => readonly [x: number, y: number] | null, shift: (x: number, width: number) => string) => {
  const canvas = usePlotCanvas()
  const plot = usePlot()
  const element = useRef<HTMLDivElement>(null)
  const latest = useRef({ place, shift })

  useLayoutEffect(() => {
    latest.current = { place, shift }
  })
  useLayoutEffect(() => {
    const move = (): void => {
      const point = latest.current.place()
      const target = element.current

      if (target === null) return

      target.style.visibility = point === null ? 'hidden' : 'visible'
      if (point === null) return

      const { left, top } = canvas.readBox(plot)

      target.style.transform = `translate(${left + point[0]}px, ${top + point[1]}px) ${latest.current.shift(point[0], plot.layout.width)}`
    }

    plot.addEventListener('plotprepare', move)
    const stop = plot.cursor.subscribe(move)

    move()

    return () => {
      plot.removeEventListener('plotprepare', move)
      stop()
    }
  })

  return element
}

/** The props of `<Anchor>`. */
export interface AnchorProps {
  /** The value of each view it stands at. */
  x: number
  y: number
  children?: ReactNode
  className?: string
  style?: CSSProperties
}

const centerOnPoint = (): string => 'translate(-50%, -50%)'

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
export const Anchor = ({ x, y, children, className, style }: AnchorProps): ReactNode => {
  const plot = usePlot()
  const element = usePlacement(() => {
    const [across, up] = [plot.x.toFraction(x), plot.y.toFraction(y)]

    return across >= 0 && across <= 1 && up >= 0 && up <= 1 ? plot.toPixels(x, y) : null
  }, centerOnPoint)
  const box = useMemo(() => ({ ...BASE, ...style }), [style])

  return (
    <div ref={element} className={className} style={box}>
      {children}
    </div>
  )
}

/** The props of `<Tooltip>`. */
export type TooltipProps = Omit<AnchorProps, 'x' | 'y'>

/** Beside the pointer, on the side with more room. */
const standBeside = (x: number, width: number): string => (x > width / 2 ? 'translate(calc(-100% - 12px), -50%)' : 'translate(12px, -50%)')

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
export const Tooltip = ({ children, className, style }: TooltipProps): ReactNode => {
  const plot = usePlot()
  const element = usePlacement(() => {
    const { cursor } = plot

    return cursor.active && (cursor.source === null || cursor.source === plot) ? plot.toPixels(cursor.x, cursor.y) : null
  }, standBeside)
  const box = useMemo(() => ({ ...BASE, pointerEvents: 'none' as const, ...style }), [style])

  return (
    <div ref={element} className={className} style={box}>
      {children}
    </div>
  )
}
