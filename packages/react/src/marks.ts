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
  ColorBarMark,
  type ColorBarMarkOptions,
  type CandlestickMarkOptions,
  ContourMark,
  type ContourMarkOptions,
  CrosshairMark,
  type CrosshairMarkOptions,
  DensityMark,
  type DensityMarkOptions,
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
  RangeSliderMark,
  type RangeSliderMarkOptions,
  RuleMark,
  type RuleMarkOptions,
  ScatterMark,
  type ScatterMarkOptions,
  SegmentMark,
  type SegmentMarkOptions,
  TreemapMark,
  type TreemapMarkOptions,
  SunburstMark,
  type SunburstMarkOptions,
  TitleMark,
  type TitleMarkOptions,
  TreeMark,
  type TreeMarkOptions,
  SankeyMark,
  type SankeyMarkOptions,
  NetworkMark,
  type NetworkMarkOptions,
  FunnelMark,
  type FunnelMarkOptions,
  GaugeMark,
  type GaugeMarkOptions,
  WaterfallMark,
  type WaterfallMarkOptions,
  StreamlineMark,
  type StreamlineMarkOptions,
  TrendMark,
  type TrendMarkOptions,
  VectorMark,
  type VectorMarkOptions,
  ViolinMark,
  type ViolinMarkOptions,
  ShapeMark,
  type ShapeMarkOptions,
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
 * Shows which part of the data another chart shows, with handles to change it. Put it in a small chart of the same data, and
 * give it the view of the other: drag an edge or the range, press elsewhere to go there, double click to show everything.
 *
 * @example
 * ```tsx
 * import { Chart, Line, RangeSlider, useAxisView } from '@plotkit/react'
 * const Explore = ({ values }: { values: Float32Array }) => {
 *   const x = useAxisView()
 *   return (
 *     <>
 *       <Chart x={x} style={{ height: 300 }}><Line data={values} /></Chart>
 *       <Chart style={{ height: 60 }}><Line data={values} /><RangeSlider view={x} /></Chart>
 *     </>
 *   )
 * }
 * ```
 */
export const RangeSlider = /* @__PURE__ */ createMarkComponent('RangeSlider', (options: RangeSliderMarkOptions) => new RangeSliderMark(options))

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
 * How many samples there are in each place, as colours: for a scatter so dense that its points hide each other.
 *
 * @example
 * ```tsx
 * import { Axes, Chart, Density } from '@plotkit/react'
 * const noise = () => Math.random() + Math.random() + Math.random()
 * const points = { x: Float32Array.from({ length: 1e6 }, noise), y: Float32Array.from({ length: 1e6 }, noise) }
 * const chart = <Chart><Axes /><Density data={points} /></Chart>
 * ```
 */
export const Density = /* @__PURE__ */ createMarkComponent('Density', (options: DensityMarkOptions) => new DensityMark(options))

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
 * What the colours of a mark stand for: its ramp beside the plot, with values. It explains the first mark that has a ramp, in a
 * flat plot or in space.
 *
 * @example
 * ```tsx
 * import { GridData } from '@plotkit/core'
 * import { Chart, ColorBar, Heatmap } from '@plotkit/react'
 * const grid = new GridData({ columns: 3, rows: 3, values: [0, 1, 0, 1, 4, 1, 0, 1, 0] })
 * const chart = (
 *   <Chart>
 *     <Heatmap data={grid} />
 *     <ColorBar title="Load (kW)" />
 *   </Chart>
 * )
 * ```
 */
export const ColorBar = /* @__PURE__ */ createMarkComponent('ColorBar', (options: ColorBarMarkOptions) => new ColorBarMark(options))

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

/**
 * Parts of a whole as tiles in tiles, whose areas are their values. Zoom into it to read the small ones.
 *
 * @example
 * ```tsx
 * import { Chart, Treemap } from '@plotkit/react'
 * const disk = { name: 'Disk', children: [{ name: 'Photos', value: 60 }, { name: 'Music', value: 25 }] }
 * const chart = <Chart margin={0}><Treemap data={disk} format={value => `${value} GB`} /></Chart>
 * ```
 */
export const Treemap = /* @__PURE__ */ createMarkComponent('Treemap', (options: TreemapMarkOptions) => new TreemapMark(options))

/**
 * A tree as rings, each generation around the one before. Without a projection it is an icicle.
 *
 * @example
 * ```tsx
 * import { Chart, Sunburst } from '@plotkit/react'
 * const year = { name: 'Year', children: [{ name: 'Home', children: [{ name: 'Rent', value: 12 }] }, { name: 'Food', value: 6 }] }
 * const chart = <Chart projection={{ innerRadius: 0.2 }} interactive={false}><Sunburst data={year} /></Chart>
 * ```
 */
export const Sunburst = /* @__PURE__ */ createMarkComponent('Sunburst', (options: SunburstMarkOptions) => new SunburstMark(options))

/**
 * Who comes under whom, as boxes and lines: an organisation chart. A line break in a name starts a second line.
 *
 * @example
 * ```tsx
 * import { Chart, Tree } from '@plotkit/react'
 * const team = { name: 'Ada\nDirector', children: [{ name: 'Grace\nEngineering' }, { name: 'Alan\nResearch' }] }
 * const chart = <Chart margin={8}><Tree data={team} /></Chart>
 * ```
 */
export const Tree = /* @__PURE__ */ createMarkComponent('Tree', (options: TreeMarkOptions) => new TreeMark(options))

/**
 * How much flows from where to where, as bands as thick as their value.
 *
 * @example
 * ```tsx
 * import { Chart, Sankey } from '@plotkit/react'
 * const nodes = [{ name: 'Gas' }, { name: 'Wind' }, { name: 'Homes' }]
 * const links = [{ from: 'Gas', to: 'Homes', value: 3 }, { from: 'Wind', to: 'Homes', value: 5 }]
 * const chart = <Chart margin={8}><Sankey nodes={nodes} links={links} /></Chart>
 * ```
 */
export const Sankey = /* @__PURE__ */ createMarkComponent('Sankey', (options: SankeyMarkOptions) => new SankeyMark(options))

/**
 * Things and the links between them, linked ones close together.
 *
 * @example
 * ```tsx
 * import { Chart, Network } from '@plotkit/react'
 * const nodes = [{ name: 'Ada' }, { name: 'Grace' }, { name: 'Alan' }]
 * const links = [{ from: 'Ada', to: 'Grace' }, { from: 'Grace', to: 'Alan' }]
 * const chart = <Chart aspect={1} margin={16}><Network nodes={nodes} links={links} /></Chart>
 * ```
 */
export const Network = /* @__PURE__ */ createMarkComponent('Network', (options: NetworkMarkOptions) => new NetworkMark(options))

/**
 * How many are left after each stage, from the first at the top.
 *
 * @example
 * ```tsx
 * import { Chart, Funnel } from '@plotkit/react'
 * const names = ['Visits', 'Sign-ups', 'Orders']
 * const chart = <Chart margin={8} interactive={false}><Funnel data={[1200, 640, 280]} names={names} /></Chart>
 * ```
 */
export const Funnel = /* @__PURE__ */ createMarkComponent('Funnel', (options: FunnelMarkOptions) => new FunnelMark(options))

/**
 * How far along a value is, or several of them on rings. The plot's `projection` says where the ring starts and how thick it is.
 *
 * @example
 * ```tsx
 * import { Chart, Gauge } from '@plotkit/react'
 * const projection = { startDegrees: -120, sweepDegrees: 240, innerRadius: 0.8 }
 * const chart = <Chart projection={projection} interactive={false}><Gauge data={72} fill="#00a884" text="72%" /></Chart>
 * ```
 */
export const Gauge = /* @__PURE__ */ createMarkComponent('Gauge', (options: GaugeMarkOptions) => new GaugeMark(options))

/**
 * What makes a total go from one value to another: each bar starts where the last one ended.
 *
 * @example
 * ```tsx
 * import { Axes, Chart, Waterfall } from '@plotkit/react'
 * const chart = (
 *   <Chart x={['Start', 'Sales', 'Rent', 'End']}>
 *     <Axes grid="y" />
 *     <Waterfall data={[120, 85, -40, 0]} totals={[0, 3]} />
 *   </Chart>
 * )
 * ```
 */
export const Waterfall = /* @__PURE__ */ createMarkComponent('Waterfall', (options: WaterfallMarkOptions) => new WaterfallMark(options))

/**
 * How the values of some groups spread, as shapes as wide as values are common there.
 *
 * @example
 * ```tsx
 * import { Axes, Chart, Violins } from '@plotkit/react'
 * const chart = (
 *   <Chart x={['Before', 'After']}>
 *     <Axes y="Response (ms)" />
 *     <Violins data={[[12, 14, 15, 18, 30], [8, 9, 11, 12, 13]]} fill="#8b5cf6" />
 *   </Chart>
 * )
 * ```
 */
export const Violins = /* @__PURE__ */ createMarkComponent('Violins', (options: ViolinMarkOptions) => new ViolinMark(options))

/**
 * Filled shapes, with holes and in many parts, in one draw: the countries of a map, from `projectRegions`.
 *
 * @example
 * ```tsx
 * import { Chart, Shapes } from '@plotkit/react'
 * const triangle = [5, 0, 9, 0, 7, 4]
 * const chart = <Chart aspect={1}><Shapes shapes={[[[triangle]]]} fill="#257de0" /></Chart>
 * ```
 */
export const Shapes = /* @__PURE__ */ createMarkComponent('Shapes', (options: ShapeMarkOptions) => new ShapeMark(options))

/**
 * A line of text over the plot, which makes room for it. It is in saved images too.
 *
 * @example
 * ```tsx
 * import { Axes, Chart, Line, Title } from '@plotkit/react'
 * const chart = <Chart><Title text="Load over a day" /><Axes /><Line data={[2, 8, 3, 9]} /></Chart>
 * ```
 */
export const Title = /* @__PURE__ */ createMarkComponent('Title', (options: TitleMarkOptions) => new TitleMark(options))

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

/**
 * The trend of some samples: a line, a curve with a formula, or one that follows them. `confidence` shades where it may lie, and an
 * `xRange` past the samples predicts.
 *
 * @example
 * ```tsx
 * import { Axes, Chart, Scatter, Trend } from '@plotkit/react'
 * const sales = { x: [1, 2, 3, 4, 5], y: [2.1, 3.9, 6.2, 7.8, 10.4] }
 * const chart = (
 *   <Chart>
 *     <Axes />
 *     <Scatter data={sales} />
 *     <Trend data={sales} stroke="tomato" confidence={0.95} xRange={[0, 8]} />
 *   </Chart>
 * )
 * ```
 */
export const Trend = /* @__PURE__ */ createMarkComponent('Trend', (options: TrendMarkOptions) => new TrendMark(options))

/**
 * An arrow at each of some points: wind, currents, gradients.
 *
 * @example
 * ```tsx
 * import { sampleVectorField, viridis } from '@plotkit/core'
 * import { Axes, Chart, Vectors } from '@plotkit/react'
 * const wind = sampleVectorField((x, y) => [-y, x], { xRange: [-1, 1], yRange: [-1, 1], columns: 16, rows: 16 })
 * const chart = (
 *   <Chart>
 *     <Axes />
 *     <Vectors data={wind} ramp={viridis} />
 *   </Chart>
 * )
 * ```
 */
export const Vectors = /* @__PURE__ */ createMarkComponent('Vectors', (options: VectorMarkOptions) => new VectorMark(options))

/**
 * Lines that follow a vector field, evenly spaced, with a head on each. Keep `field` the same between renders: another one is traced again.
 *
 * @example
 * ```tsx
 * import type { VectorFunction } from '@plotkit/core'
 * import { Axes, Chart, Streamlines } from '@plotkit/react'
 * const flow: VectorFunction = (x, y) => [y, Math.sin(x)]
 * const chart = (
 *   <Chart aspect={1}>
 *     <Axes />
 *     <Streamlines field={flow} xRange={[-6, 6]} yRange={[-3, 3]} stroke="#257de0" />
 *   </Chart>
 * )
 * ```
 */
export const Streamlines = /* @__PURE__ */ createMarkComponent('Streamlines', (options: StreamlineMarkOptions) => new StreamlineMark(options))
