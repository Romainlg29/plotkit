import {
  ClickSelect as ClickSelectInteraction,
  type ClickSelectOptions,
  LassoSelect as LassoSelectInteraction,
  type LassoSelectOptions,
  type DefaultInteractionOptions,
  DoubleClickReset as DoubleClickResetInteraction,
  type DoubleClickResetOptions,
  DragOrbit as DragOrbitInteraction,
  type DragOrbitOptions,
  DragPan as DragPanInteraction,
  type DragPanOptions,
  DragSelect as DragSelectInteraction,
  type DragSelectOptions,
  DragZoom as DragZoomInteraction,
  type DragZoomOptions,
  KeyOrbit as KeyOrbitInteraction,
  type KeyOrbitOptions,
  KeyPan as KeyPanInteraction,
  type KeyPanOptions,
  KeyRead as KeyReadInteraction,
  type KeyReadOptions,
  KeyReset as KeyResetInteraction,
  type KeyResetOptions,
  KeyZoom as KeyZoomInteraction,
  type KeyZoomOptions,
  PinchZoom as PinchZoomInteraction,
  type PinchZoomOptions,
  WheelPan as WheelPanInteraction,
  type WheelPanOptions,
  WheelZoom as WheelZoomInteraction,
  type WheelZoomOptions,
} from '@plotkit/core'
import { type ReactNode, useLayoutEffect } from 'react'

import { usePlot } from './contexts.js'
import { createInteractionComponent } from './createInteractionComponent.js'
import { useInstance } from './useInstance.js'

/**
 * Turning the wheel zooms around the pointer. Give it `keys` to leave a plain wheel to the page.
 *
 * @example
 * ```tsx
 * import { Chart, WheelZoom, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <WheelZoom axes="x" keys="Control" />
 *   </Chart>
 * )
 * ```
 */
export const WheelZoom = /* @__PURE__ */ createInteractionComponent('WheelZoom', (options: WheelZoomOptions) => new WheelZoomInteraction(options))

/**
 * Turning the wheel pans, sideways too with a trackpad.
 *
 * @example
 * ```tsx
 * import { Chart, WheelPan, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <WheelPan axes="x" keys="Shift" />
 *   </Chart>
 * )
 * ```
 */
export const WheelPan = /* @__PURE__ */ createInteractionComponent('WheelPan', (options: WheelPanOptions) => new WheelPanInteraction(options))

/**
 * Two fingers zoom around the point between them.
 *
 * @example
 * ```tsx
 * import { Chart, PinchZoom, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <PinchZoom axes="x" />
 *   </Chart>
 * )
 * ```
 */
export const PinchZoom = /* @__PURE__ */ createInteractionComponent('PinchZoom', (options: PinchZoomOptions) => new PinchZoomInteraction(options))

/**
 * Dragging moves the data with the pointer.
 *
 * @example
 * ```tsx
 * import { Chart, DragPan, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <DragPan button="middle" />
 *   </Chart>
 * )
 * ```
 */
export const DragPan = /* @__PURE__ */ createInteractionComponent('DragPan', (options: DragPanOptions) => new DragPanInteraction(options))

/**
 * Dragging a box zooms into it.
 *
 * @example
 * ```tsx
 * import { Chart, DragZoom, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <DragZoom axes="x" keys="z" />
 *   </Chart>
 * )
 * ```
 */
export const DragZoom = /* @__PURE__ */ createInteractionComponent('DragZoom', (options: DragZoomOptions) => new DragZoomInteraction(options))

/**
 * Dragging selects a range, for the app to use.
 *
 * @example
 * ```tsx
 * import { Chart, DragSelect, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <DragSelect axes="x" onSelect={({ x }) => console.log(x)} />
 *   </Chart>
 * )
 * ```
 */
export const DragSelect = /* @__PURE__ */ createInteractionComponent('DragSelect', (options: DragSelectOptions) => new DragSelectInteraction(options))

/**
 * A double click shows everything again.
 *
 * @example
 * ```tsx
 * import { Chart, DoubleClickReset, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <DoubleClickReset />
 *   </Chart>
 * )
 * ```
 */
export const DoubleClickReset = /* @__PURE__ */ createInteractionComponent(
  'DoubleClickReset',
  (options: DoubleClickResetOptions) => new DoubleClickResetInteraction(options),
)

/**
 * Keys zoom in and out, on the plot under the pointer or with the focus.
 *
 * @example
 * ```tsx
 * import { Chart, KeyZoom, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <KeyZoom zoomIn="i" zoomOut="o" />
 *   </Chart>
 * )
 * ```
 */
export const KeyZoom = /* @__PURE__ */ createInteractionComponent('KeyZoom', (options: KeyZoomOptions) => new KeyZoomInteraction(options))

/**
 * Keys move the view, the arrows unless you name others.
 *
 * @example
 * ```tsx
 * import { Chart, KeyPan, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <KeyPan left="a" right="d" up="w" down="s" />
 *   </Chart>
 * )
 * ```
 */
export const KeyPan = /* @__PURE__ */ createInteractionComponent('KeyPan', (options: KeyPanOptions) => new KeyPanInteraction(options))

/**
 * Dragging turns a 3D plot. `button` and `keys` say with what.
 *
 * @example
 * ```tsx
 * import { Chart3D, DragOrbit, DragPan, Scatter3D } from '@plotkit/react'
 * const chart = (
 *   <Chart3D>
 *     <Scatter3D data={[[1, 2, 3], [2, 1, 5]]} />
 *     <DragPan />
 *     <DragOrbit keys="Alt" />
 *   </Chart3D>
 * )
 * ```
 */
export const DragOrbit = /* @__PURE__ */ createInteractionComponent('DragOrbit', (options: DragOrbitOptions) => new DragOrbitInteraction(options))

/**
 * Keys turn a 3D plot, the arrows unless you name others.
 *
 * @example
 * ```tsx
 * import { Chart3D, DefaultInteractions, KeyOrbit, Scatter3D } from '@plotkit/react'
 * const chart = (
 *   <Chart3D>
 *     <Scatter3D data={[[1, 2, 3], [2, 1, 5]]} />
 *     <DefaultInteractions />
 *     <KeyOrbit left="a" right="d" up="w" down="s" />
 *   </Chart3D>
 * )
 * ```
 */
export const KeyOrbit = /* @__PURE__ */ createInteractionComponent('KeyOrbit', (options: KeyOrbitOptions) => new KeyOrbitInteraction(options))

/**
 * Reads the chart value by value with the arrow keys, once it has the focus: crosshairs and tooltips show each, and a screen reader says
 * it. Give marks a `name`, and the chart a `label`.
 *
 * @example
 * ```tsx
 * import { Axes, Chart, Crosshair, DefaultInteractions, KeyRead, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart label="Load over a day">
 *     <Axes />
 *     <Line data={[2, 8, 3, 9]} name="Load" />
 *     <Crosshair lines="x" />
 *     <DefaultInteractions />
 *     <KeyRead />
 *   </Chart>
 * )
 * ```
 */
export const KeyRead = /* @__PURE__ */ createInteractionComponent('KeyRead', (options: KeyReadOptions) => new KeyReadInteraction(options))

/**
 * A click on a point, a bar, a slice or a line gives you which, and a drag stays free for panning. Show the result with the
 * `selected` prop of the mark.
 *
 * @example
 * ```tsx
 * import { Chart, ClickSelect, DefaultInteractions, Scatter } from '@plotkit/react'
 * import { useState } from 'react'
 * const Points = ({ data }: { data: { x: number[]; y: number[] } }) => {
 *   const [selected, setSelected] = useState<number[] | null>(null)
 *   return (
 *     <Chart>
 *       <Scatter data={data} radius={6} selected={selected} />
 *       <DefaultInteractions />
 *       <ClickSelect onSelect={part => setSelected(part && [part.index])} />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const ClickSelect = /* @__PURE__ */ createInteractionComponent('ClickSelect', (options: ClickSelectOptions) => new ClickSelectInteraction(options))

/**
 * Dragging draws an outline, and gives you the points, bars or anything else inside, in a flat, polar or 3D plot. For a box, use the
 * `onSelectParts` of `<DragSelect>`.
 *
 * @example
 * ```tsx
 * import { Chart, DragPan, LassoSelect, Scatter } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Scatter data={{ x: [1, 2, 3], y: [3, 1, 2] }} radius={6} />
 *     <LassoSelect keys="Shift" onSelect={parts => console.log(parts.flatMap(({ indices }) => indices))} />
 *     <DragPan />
 *   </Chart>
 * )
 * ```
 */
export const LassoSelect = /* @__PURE__ */ createInteractionComponent('LassoSelect', (options: LassoSelectOptions) => new LassoSelectInteraction(options))

/**
 * A key shows everything again.
 *
 * @example
 * ```tsx
 * import { Chart, KeyReset, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <KeyReset press="Escape" />
 *   </Chart>
 * )
 * ```
 */
export const KeyReset = /* @__PURE__ */ createInteractionComponent('KeyReset', (options: KeyResetOptions) => new KeyResetInteraction(options))

/**
 * What a plot does without any interaction: dragging pans (or turns, in 3D), the wheel and two fingers zoom, a double click resets. Any
 * interaction you add replaces them: put this one beside yours to keep them. `wheelKeys` leaves a plain wheel to the page.
 *
 * @example
 * ```tsx
 * import { Chart, DefaultInteractions, KeyZoom, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Line data={[2, 8, 3, 9]} />
 *     <DefaultInteractions axes="x" />
 *     <KeyZoom axes="x" />
 *   </Chart>
 * )
 * ```
 */
export const DefaultInteractions = ({ axes = 'both', wheelKeys }: DefaultInteractionOptions): ReactNode => {
  const plot = usePlot()
  // A list written in place is another one at each render, but reads the same
  const interactions = useInstance(
    () => plot.createInteractions(wheelKeys === undefined ? { axes } : { axes, wheelKeys }),
    [plot, axes, typeof wheelKeys === 'object' ? wheelKeys.join(' ') : wheelKeys],
  )

  useLayoutEffect(() => {
    plot.add(...interactions)

    return () => {
      plot.remove(...interactions)
    }
  }, [plot, interactions])

  return null
}
