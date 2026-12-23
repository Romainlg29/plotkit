import {
  AreaMark,
  type AreaMarkOptions,
  AxesMark,
  type AxesMarkOptions,
  AxisMark,
  type AxisMarkOptions,
  BandMark,
  type BandMarkOptions,
  BarMark,
  type BarMarkOptions,
  BoxPlotMark,
  type BoxPlotMarkOptions,
  CandlestickMark,
  type CandlestickMarkOptions,
  ContourMark,
  type ContourMarkOptions,
  CrosshairMark,
  type CrosshairMarkOptions,
  ErrorBarMark,
  type ErrorBarMarkOptions,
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
  PieMark,
  type PieMarkOptions,
  PolarAxisMark,
  type PolarAxisMarkOptions,
  PolygonMark,
  type PolygonMarkOptions,
  RuleMark,
  type RuleMarkOptions,
  ScatterMark,
  type ScatterMarkOptions,
  SegmentMark,
  type SegmentMarkOptions,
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

/**
 * What most charts stand on: a grid, an axis at the bottom and one on the left. Put it first, behind the data.
 *
 * @example
 * ```tsx
 * import { Axes, Chart, Line } from '@plotkit/react'
 * const chart = (
 *   <Chart>
 *     <Axes x="Time (h)" y={{ title: 'Load', format: value => `${value} kW` }} grid="y" />
 *     <Line data={[2, 8, 3, 9]} />
 *   </Chart>
 * )
 * ```
 */
export const Axes = /* @__PURE__ */ createMarkComponent('Axes', (options: AxesMarkOptions) => new AxesMark(options))

/**
 * Parts of a whole, in a polar plot. The plot's `projection` makes a ring or a half circle of it.
 *
 * @example
 * ```tsx
 * import { Chart, Pie } from '@plotkit/react'
 * const chart = (
 *   <Chart projection={{ innerRadius: 0.6 }} interactive={false}>
 *     <Pie data={[45, 30, 25]} fills={['#257de0', '#f47230', '#00b894']} cornerRadius={4} />
 *   </Chart>
 * )
 * ```
 */
export const Pie = /* @__PURE__ */ createMarkComponent('Pie', (options: PieMarkOptions) => new PieMark(options))

/**
 * Separate straight lines, each from one point to another.
 *
 * @example
 * ```tsx
 * import { Chart, Scatter, Segments } from '@plotkit/react'
 * const x = [1, 2, 3]
 * const y = [4, 9, 6]
 * const lollipops = (
 *   <Chart x={[0, 4]} y={[0, 10]}>
 *     <Segments data={{ x, y: [0, 0, 0], toY: y }} />
 *     <Scatter data={{ x, y }} radius={6} />
 *   </Chart>
 * )
 * ```
 */
export const Segments = /* @__PURE__ */ createMarkComponent('Segments', (options: SegmentMarkOptions) => new SegmentMark(options))

/**
 * How far each value may be off: a line from a low to a high, with a cap at both ends.
 *
 * @example
 * ```tsx
 * import { Chart, ErrorBars, Scatter } from '@plotkit/react'
 * const x = [1, 2, 3]
 * const chart = (
 *   <Chart>
 *     <ErrorBars data={{ x, low: [2, 5, 4], high: [4, 9, 7] }} />
 *     <Scatter data={{ x, y: [3, 7, 5] }} />
 *   </Chart>
 * )
 * ```
 */
export const ErrorBars = /* @__PURE__ */ createMarkComponent('ErrorBars', (options: ErrorBarMarkOptions) => new ErrorBarMark(options))

/**
 * How the values of some groups spread: quartiles, median, whiskers and outliers, worked out from the values.
 *
 * @example
 * ```tsx
 * import { Axes, BoxPlot, Chart } from '@plotkit/react'
 * const chart = (
 *   <Chart x={['Before', 'After']}>
 *     <Axes y="Response (ms)" />
 *     <BoxPlot data={[[12, 14, 15, 18, 40], [8, 9, 11, 12, 13]]} fill="#38bdf8" />
 *   </Chart>
 * )
 * ```
 */
export const BoxPlot = /* @__PURE__ */ createMarkComponent('BoxPlot', (options: BoxPlotMarkOptions) => new BoxPlotMark(options))

/**
 * Prices as candles: a body from open to close, on a line from low to high.
 *
 * @example
 * ```tsx
 * import { Axes, Candlesticks, Chart } from '@plotkit/react'
 * const prices = { x: [0, 1, 2], open: [10, 12, 11], high: [13, 14, 12], low: [9, 10, 8], close: [12, 11, 9] }
 * const chart = (
 *   <Chart>
 *     <Axes />
 *     <Candlesticks data={prices} />
 *   </Chart>
 * )
 * ```
 */
export const Candlesticks = /* @__PURE__ */ createMarkComponent('Candlesticks', (options: CandlestickMarkOptions) => new CandlestickMark(options))

/**
 * Lines through equal values of a grid, as the heights on a map.
 *
 * @example
 * ```tsx
 * import { GridData } from '@plotkit/core'
 * import { Chart, Contours, Heatmap } from '@plotkit/react'
 * const grid = new GridData({ columns: 3, rows: 3, values: [0, 1, 0, 1, 4, 1, 0, 1, 0] })
 * const chart = (
 *   <Chart>
 *     <Heatmap data={grid} />
 *     <Contours data={grid} levels={[1, 2, 3]} stroke="white" />
 *   </Chart>
 * )
 * ```
 */
export const Contours = /* @__PURE__ */ createMarkComponent('Contours', (options: ContourMarkOptions) => new ContourMark(options))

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
