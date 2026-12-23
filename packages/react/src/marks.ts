import {
  AreaMark,
  type AreaMarkOptions,
  AxisMark,
  type AxisMarkOptions,
  BandMark,
  type BandMarkOptions,
  BarMark,
  type BarMarkOptions,
  CrosshairMark,
  type CrosshairMarkOptions,
  GridMark,
  type GridMarkOptions,
  HeatmapMark,
  type HeatmapMarkOptions,
  LabelMark,
  type LabelMarkOptions,
  type MarkOptions,
  type PlotLabel,
  LineMark,
  type LineMarkOptions,
  PolarAxisMark,
  type PolarAxisMarkOptions,
  PolygonMark,
  type PolygonMarkOptions,
  RuleMark,
  type RuleMarkOptions,
  ScatterMark,
  type ScatterMarkOptions,
} from '@plotkit/three'

import { createMarkComponent } from './createMarkComponent.js'
import { SingleLabelMark } from './SingleLabelMark.js'

/**
 * A line through samples. More samples than pixels cost no more: each pixel draws its extremes.
 *
 * @example
 * ```tsx
 * import { Line, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Line data={[2, 8, 3, 9]} stroke="#38bdf8" width={2} />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Line = /* @__PURE__ */ createMarkComponent('Line', (options: LineMarkOptions) => new LineMark(options))

/**
 * The surface between samples and a base value. Give a `<Line>` the same data for its edge.
 *
 * @example
 * ```tsx
 * import { Area, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Area data={[2, 8, 3, 9]} fill="#38bdf8" opacity={0.4} baseOpacity={0} />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Area = /* @__PURE__ */ createMarkComponent('Area', (options: AreaMarkOptions) => new AreaMark(options))

/**
 * A symbol at each sample.
 *
 * @example
 * ```tsx
 * import { Plot, PlotCanvas, Scatter } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Scatter data={{ x: [1, 2, 3], y: [4, 1, 7] }} radius={5} fills={['tomato', 'gold', 'teal']} />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Scatter = /* @__PURE__ */ createMarkComponent('Scatter', (options: ScatterMarkOptions) => new ScatterMark(options))

/**
 * A bar from a base value to each sample.
 *
 * @example
 * ```tsx
 * import { Bars, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Bars data={[2, 8, 3, 9]} fill="#38bdf8" cornerRadius={4} />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Bars = /* @__PURE__ */ createMarkComponent('Bars', (options: BarMarkOptions) => new BarMark(options))

/**
 * A shaded range of x, of y, or both.
 *
 * @example
 * ```tsx
 * import { Band, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Band x={[1, 2]} fill="gold" />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Band = /* @__PURE__ */ createMarkComponent('Band', (options: BandMarkOptions) => new BandMark(options))

/**
 * A line across the plot at one value.
 *
 * @example
 * ```tsx
 * import { Plot, PlotCanvas, Rule } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Rule y={7} stroke="tomato" dash={[6, 4]} />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Rule = /* @__PURE__ */ createMarkComponent('Rule', (options: RuleMarkOptions) => new RuleMark(options))

/**
 * A filled shape. For its outline, give a `<Line closed>` the same data.
 *
 * @example
 * ```tsx
 * import { Plot, PlotCanvas, Polygon } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Polygon data={[[1, 1], [9, 2], [5, 8]]} fill="#a78bfa" />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Polygon = /* @__PURE__ */ createMarkComponent('Polygon', (options: PolygonMarkOptions) => new PolygonMark(options))

/**
 * A grid of values as colours.
 *
 * @example
 * ```tsx
 * import { GridData } from '@plotkit/core'
 * import { Heatmap, Plot, PlotCanvas } from '@plotkit/react'
 * const grid = new GridData({ columns: 2, rows: 2, values: [1, 2, 3, 4] })
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 2]} y={[0, 2]}>
 *       <Heatmap data={grid} xRange={[0, 2]} yRange={[0, 2]} valueRange={[1, 4]} />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Heatmap = /* @__PURE__ */ createMarkComponent('Heatmap', (options: HeatmapMarkOptions) => new HeatmapMark(options))

/**
 * Texts at values of the plot, in one draw.
 *
 * @example
 * ```tsx
 * import { Labels, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Labels labels={[{ text: 'Peak', x: 3, y: 9, offset: [0, -10] }]} weight={600} />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Labels = /* @__PURE__ */ createMarkComponent('Labels', (options: LabelMarkOptions) => new LabelMark(options))

/**
 * Lines at round values of the axes. Put it first, behind the data.
 *
 * @example
 * ```tsx
 * import { Grid, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Grid lines="y" />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Grid = /* @__PURE__ */ createMarkComponent('Grid', (options: GridMarkOptions) => new GridMark(options))

/**
 * An axis along one side of the plot, which makes room for it.
 *
 * @example
 * ```tsx
 * import { Axis, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Axis edge="bottom" title="Distance (km)" />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Axis = /* @__PURE__ */ createMarkComponent('Axis', (options: AxisMarkOptions) => new AxisMark(options))

/**
 * The values around a polar plot and from its centre out.
 *
 * @example
 * ```tsx
 * import { Plot, PlotCanvas, PolarAxis } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 360]} y={[0, 50]} projection={{ startDegrees: 0 }}>
 *       <PolarAxis xTicks={8} />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const PolarAxis = /* @__PURE__ */ createMarkComponent('PolarAxis', (options: PolarAxisMarkOptions) => new PolarAxisMark(options))

/**
 * Lines through the value under the pointer.
 *
 * @example
 * ```tsx
 * import { Crosshair, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Crosshair lines="x" />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Crosshair = /* @__PURE__ */ createMarkComponent('Crosshair', (options: CrosshairMarkOptions) => new CrosshairMark(options))

/** The props of `<Label>`. */
export interface LabelProps extends PlotLabel, MarkOptions {}

/**
 * One text at a value of the plot. For many, `<Labels>` draws them all at once.
 *
 * @example
 * ```tsx
 * import { Label, Plot, PlotCanvas } from '@plotkit/react'
 * const chart = (
 *   <PlotCanvas>
 *     <Plot x={[0, 10]} y={[0, 10]}>
 *       <Label text="Peak" x={3} y={9} offset={[0, -10]} weight={600} />
 *     </Plot>
 *   </PlotCanvas>
 * )
 * ```
 */
export const Label = /* @__PURE__ */ createMarkComponent('Label', (options: LabelProps) => new SingleLabelMark(options))
