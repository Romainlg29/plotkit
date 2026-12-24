import { AxisView, type AxisViewOptions, Cursor, OrbitView, type OrbitViewOptions, type SampleData, toSampleSeries } from '@plotkit/core'
import { type PlotHit } from '@plotkit/three'
import { use, useLayoutEffect, useRef, useSyncExternalStore } from 'react'

import { PlotContext, usePlot } from './contexts.js'
import { useInstance } from './useInstance.js'
import { isSameOption } from './changedOptions.js'

/**
 * A view to share between plots, which then pan and zoom together. Without a domain it fits what all of them draw. A new
 * domain keeps the reader's zoom; `transition` makes the view glide there. The other options are read once.
 *
 * @example
 * ```tsx
 * import { useAxisView } from '@plotkit/react'
 * const useTimeline = (seconds: number) => useAxisView({ domain: [0, seconds], maximumZoom: 1000 })
 * ```
 */
export const useAxisView = (options: AxisViewOptions = {}): AxisView => {
  const view = useInstance(() => new AxisView(options), [])
  const { domain, transition = false } = options
  const applied = useRef(domain)

  useLayoutEffect(() => {
    view.transition = transition
    if (isSameOption(applied.current, domain)) return

    applied.current = domain
    if (domain !== undefined) view.setDomain(domain)
  })

  return view
}

/**
 * Where 3D plots are seen from, to share between them so that they turn together, or to turn from a button. The options are where
 * it starts, and are read once.
 *
 * @example
 * ```tsx
 * import { Chart3D, Scatter3D, useOrbitView } from '@plotkit/react'
 * const Cloud = ({ points }: { points: [number, number, number][] }) => {
 *   const orbit = useOrbitView({ azimuthDegrees: 45 })
 *   return (
 *     <>
 *       <button onClick={() => orbit.turnTo(0, 90)}>From above</button>
 *       <Chart3D orbit={orbit}><Scatter3D data={points} /></Chart3D>
 *     </>
 *   )
 * }
 * ```
 */
export const useOrbitView = (options: OrbitViewOptions = {}): OrbitView => useInstance(() => new OrbitView(options), [])

/**
 * The part of an axis on screen, as `[start, end]`. The component renders again each time it moves: keep it small.
 *
 * @example
 * ```tsx
 * import type { AxisView } from '@plotkit/core'
 * import { useAxisRange } from '@plotkit/react'
 * const Range = ({ view }: { view: AxisView }) => {
 *   const [start, end] = useAxisRange(view)
 *   return <output>{start.toFixed(1)} to {end.toFixed(1)}</output>
 * }
 * ```
 */
export const useAxisRange = (view: AxisView): readonly [start: number, end: number] => {
  useSyncExternalStore(view.subscribe, view.getVersion, view.getVersion)

  return [view.start, view.end]
}

/**
 * A cursor to share between plots: pointing at one shows on all of them.
 *
 * @example
 * ```tsx
 * import { Crosshair, Plot, PlotCanvas, useCursor } from '@plotkit/react'
 * const Linked = () => {
 *   const cursor = useCursor()
 *   return ['a', 'b'].map(name => (
 *     <PlotCanvas key={name} style={{ height: 200 }}>
 *       <Plot x={[0, 1]} y={[0, 1]} cursor={cursor}><Crosshair lines="x" /></Plot>
 *     </PlotCanvas>
 *   ))
 * }
 * ```
 */
export const useCursor = (): Cursor => useInstance(() => new Cursor(), [])

/** Where the reader points, in the plot's values; null when they do not. `z` is NaN in a flat plot. */
export type CursorValue = { readonly x: number; readonly y: number; readonly z: number } | null

const IDLE_CURSOR = /* @__PURE__ */ new Cursor()

/**
 * The values under the pointer, of a cursor or of the plot around the component. It renders again each time they change:
 * keep it small.
 *
 * @example
 * ```tsx
 * import { Tooltip, useCursorValue } from '@plotkit/react'
 * const Readout = () => {
 *   const value = useCursorValue()
 *   return value === null ? null : <span>{value.y.toFixed(2)} at {value.x.toFixed(1)} s</span>
 * }
 * const readout = <Tooltip><Readout /></Tooltip>
 * ```
 */
export const useCursorValue = (cursor?: Cursor): CursorValue => {
  const plot = use(PlotContext)
  const source = cursor ?? plot?.cursor

  if (source === undefined) throw new Error('useCursorValue() must sit inside <Plot>, or be given a cursor.')

  useSyncExternalStore(source.subscribe, source.getVersion, IDLE_CURSOR.getVersion)

  return source.active ? { x: source.x, y: source.y, z: source.z } : null
}

/**
 * What the reader points at in the plot around the component, for a tooltip: `index` finds the row it came from, and `mark` tells
 * which mark it is of. For a line that is the nearest, a few pixels around it. It renders again when the pointer moves: keep it small.
 *
 * @example
 * ```tsx
 * import { Chart3D, Scatter3D, Tooltip, useHit } from '@plotkit/react'
 * const cities = [{ name: 'Brest', at: [0, 1, 4] as const }, { name: 'Lyon', at: [3, 0, 9] as const }]
 * const points = cities.map(city => city.at)
 * const Name = () => <>{cities[useHit()?.index ?? 0]?.name}</>
 * const chart = <Chart3D><Scatter3D data={points} radius={8} /><Tooltip><Name /></Tooltip></Chart3D>
 * ```
 */
export const useHit = (): PlotHit | null => {
  const plot = usePlot()

  useSyncExternalStore(plot.cursor.subscribe, plot.cursor.getVersion, IDLE_CURSOR.getVersion)

  return plot.hit
}

/** The sample closest to the pointer; null when the reader does not point, or there is none. */
export type NearestSample = { readonly x: number; readonly y: number; readonly index: number } | null

/**
 * The sample whose x is closest to the pointer's, for a tooltip: `index` finds the row it came from. It renders again when
 * the pointer moves: keep it small. Without `cursor`, it follows the one of the plot around it.
 *
 * @example
 * ```tsx
 * import { Chart, Line, Tooltip, useNearestSample } from '@plotkit/react'
 * const loads = [2, 8, 3, 9]
 * const Readout = () => {
 *   const sample = useNearestSample(loads)
 *   return sample === null ? null : <span>{sample.y} kW at {sample.x} h</span>
 * }
 * const chart = <Chart><Line data={loads} /><Tooltip><Readout /></Tooltip></Chart>
 * ```
 */
export const useNearestSample = (data: SampleData, cursor?: Cursor): NearestSample => {
  const value = useCursorValue(cursor)

  if (value === null) return null

  const series = toSampleSeries(data)
  const index = series.findNearest(value.x)

  return index === null ? null : { x: series.getX(index), y: series.getY(index), index }
}
