import { createHistogram, DragZoom, KeyPan, KeyReset, KeyZoom, stackLayers, WheelZoom } from '@plotkit/core'
import { GridData } from '@plotkit/core'
import {
  AreaMark,
  AxesMark,
  AxisMark,
  BarMark,
  BoxPlotMark,
  CandlestickMark,
  ContourMark,
  ErrorBarMark,
  FunnelMark,
  GaugeMark,
  GridMark,
  HeatmapMark,
  LineMark,
  NetworkMark,
  PieMark,
  Plot,
  PolarAxisMark,
  SankeyMark,
  ScatterMark,
  SegmentMark,
  ShapeMark,
  SunburstMark,
  TreeMark,
  TreemapMark,
  ViolinMark,
  WaterfallMark,
} from '@plotkit/three'

import { createField, createRandom } from './data.ts'
import type { VanillaScene } from './vanilla.ts'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const STACKED = [
  [3, 5, 2, 6, 4, 2, 1],
  [2, 1, 4, 2, 5, 3, 2],
  [-1, -2, -1, -3, -1, -2, -1],
] as const
const WAVE = [2, 6, 3, 9, 4, 7, 5]

/** A tree of three branches, in the colours of the scene. */
const createTree = (colors: readonly string[]) => ({
  name: 'All',
  children: ['North', 'South', 'West'].map((name, i) => ({
    name,
    color: colors[i]!,
    children: [
      { name: `${name} one`, value: 6 - i },
      { name: `${name} two`, value: 3 + i },
      { name: `${name} three`, value: 2 },
    ],
  })),
})

/** The chart types built from others, drawn on both backends by the browser checks. */
export const chartScenes: readonly (readonly [string, VanillaScene])[] = [
  [
    'curves',
    {
      title: 'Curves',
      build(canvas, [first, second, third]) {
        const upper = WAVE.map(value => value + 2)

        canvas.add(
          new Plot().add(
            new AxesMark(),
            new AreaMark({ data: upper, base: WAVE, fill: third, opacity: 0.35, curve: 'smooth' }),
            new LineMark({ data: WAVE, stroke: first, width: 3, curve: 'smooth' }),
            new LineMark({ data: WAVE.map(value => value - 2), stroke: second, width: 3, curve: 'step' }),
          ),
        )
      },
    },
  ],
  [
    'stacked',
    {
      title: 'Stacked bars',
      build(canvas, colors) {
        const layers = stackLayers(STACKED)

        canvas.add(
          new Plot({ x: DAYS }).add(
            new AxesMark({ grid: 'y' }),
            ...layers.map((layer, i) => new BarMark({ ...layer, fill: colors[i]!, gap: 2, cornerRadius: 4, roundedCorners: 'all' })),
          ),
        )
      },
    },
  ],
  [
    'across',
    {
      title: 'Bars across',
      build(canvas, [first, second]) {
        canvas.add(
          new Plot({ y: DAYS }).add(
            new AxesMark({ grid: 'x' }),
            new BarMark({ data: WAVE, direction: 'across', fill: first, cornerRadius: 6, barWidth: 0.4, offset: -0.2 }),
            new BarMark({
              data: WAVE,
              base: WAVE.map(value => value - 2),
              direction: 'across',
              fill: second,
              cornerRadius: 6,
              roundedCorners: 'all',
              barWidth: 0.4,
              offset: 0.2,
            }),
          ),
        )
      },
    },
  ],
  [
    'pie',
    {
      title: 'Pie',
      build(canvas, [first, second, third]) {
        const data = [45, 30, 20, 5]
        const fills = [first, second, third, '#888888']

        canvas.add(
          new Plot({ projection: 'polar', interactive: false, region: { width: 0.5 } }).add(new PieMark({ data, fills, gap: 3 })),
          new Plot({ projection: { innerRadius: 0.6 }, interactive: false, region: { left: 0.5, width: 0.5 } }).add(
            new PieMark({ data, fills, cornerRadius: 8, gap: 4 }),
          ),
        )
      },
    },
  ],
  [
    'rose',
    {
      title: 'Polar bars',
      build(canvas, colors) {
        const layers = stackLayers(STACKED.map(layer => layer.map(value => Math.abs(value))))

        canvas.add(
          new Plot({ x: DAYS, projection: { innerRadius: 0.1 } }).add(
            new GridMark({ lines: 'y' }),
            ...layers.map((layer, i) => new BarMark({ ...layer, fill: colors[i]!, gap: 2, barWidth: 0.9 })),
            new PolarAxisMark(),
          ),
        )
      },
    },
  ],
  [
    'statistics',
    {
      title: 'Histogram, error bars and boxes',
      build(canvas, [first, second, third]) {
        const random = createRandom(5)
        const values = Array.from({ length: 4000 }, () => (random() + random() + random()) * 10)
        const histogram = createHistogram(values, { bins: 30 })
        const x = [1, 2, 3, 4]

        canvas.add(
          new Plot({ region: { width: 0.34 } }).add(new AxesMark(), new BarMark({ data: histogram, barWidth: histogram.binWidth, gap: 1, fill: first })),
          new Plot({ x: [0, 5], region: { left: 0.34, width: 0.33 } }).add(
            new AxesMark(),
            new ErrorBarMark({ data: { x, low: [2, 5, 4, 6], high: [4, 9, 7, 9] } }),
            new ScatterMark({ data: { x, y: [3, 7, 5, 8] }, radius: 5, fill: second }),
          ),
          new Plot({ x: ['A', 'B'], region: { left: 0.67, width: 0.33 } }).add(
            new AxesMark(),
            new BoxPlotMark({ data: [values.slice(0, 200), [...values.slice(200, 260).map(value => value * 0.6), 40]], fill: third }),
          ),
        )
      },
    },
  ],
  [
    'candles',
    {
      title: 'Candlesticks',
      build(canvas, [first]) {
        const random = createRandom(9)
        const close = [100]
        const open: number[] = []

        for (let i = 0; i < 40; i++) {
          open.push(close.at(-1)!)
          close.push(close.at(-1)! + (random() - 0.48) * 8)
        }

        close.shift()
        const x = open.map((_value, i) => i)
        const high = open.map((value, i) => Math.max(value, close[i]!) + random() * 3)
        const low = open.map((value, i) => Math.min(value, close[i]!) - random() * 3)

        canvas.add(new Plot().add(new AxesMark(), new CandlestickMark({ data: { x, open, high, low, close }, rising: first })))
      },
    },
  ],
  [
    'contours',
    {
      title: 'Contours',
      build(canvas) {
        const data = new GridData({ columns: 96, rows: 48, values: createField(96, 48) })

        canvas.add(
          new Plot().add(
            new HeatmapMark({ data, interpolation: 'linear' }),
            new ContourMark({ data, stroke: 'white', width: 1.5 }),
            new AxisMark({ edge: 'left' }),
          ),
        )
      },
    },
  ],
  [
    'symbols',
    {
      title: 'Symbols and separate lines',
      build(canvas, [first, second]) {
        const plot = new Plot({ x: [0, 7], y: [0, 3] }).add(new AxesMark({ grid: 'none' }))

        for (const [i, symbol] of (['circle', 'square', 'diamond', 'triangle', 'cross', 'dash'] as const).entries()) {
          plot.add(
            new SegmentMark({ data: { x: [i + 1], y: [0], toY: [1] }, stroke: second, width: 2 }),
            new ScatterMark({ data: { x: [i + 1], y: [1] }, symbol, radius: 14, fill: first }),
            new ScatterMark({ data: { x: [i + 1], y: [2] }, symbol, radius: 14, fill: first, stroke: second, strokeWidth: 3 }),
          )
        }

        canvas.add(plot)
      },
    },
  ],
  [
    'trees',
    {
      title: 'Treemap, sunburst, icicle and tree',
      build(canvas, colors) {
        const data = createTree(colors)
        const half = { width: 0.5, height: 0.5 }

        canvas.add(
          new Plot({ region: half, margin: 4 }).add(new TreemapMark({ data, format: value => `${value} GB` })),
          new Plot({ region: { ...half, left: 0.5 }, margin: 4, projection: { innerRadius: 0.2 } }).add(new SunburstMark({ data })),
          new Plot({ region: { ...half, top: 0.5 }, margin: 4 }).add(new SunburstMark({ data })),
          new Plot({ region: { ...half, left: 0.5, top: 0.5 }, margin: 4 }).add(new TreeMark({ data, direction: 'right' })),
        )
      },
    },
  ],
  [
    'flows',
    {
      title: 'Sankey, network, funnel and gauge',
      build(canvas, [first, second, third]) {
        const nodes = [
          { name: 'Wind', color: first },
          { name: 'Gas', color: second },
          { name: 'Grid', color: third },
          { name: 'Homes', color: first },
        ]
        const links = [
          { from: 'Wind', to: 'Grid', value: 5 },
          { from: 'Gas', to: 'Grid', value: 3 },
          { from: 'Gas', to: 'Homes', value: 2 },
          { from: 'Grid', to: 'Homes', value: 8 },
        ]
        const half = { width: 0.5, height: 0.5 }

        canvas.add(
          new Plot({ region: half, margin: 8 }).add(new SankeyMark({ nodes, links, linkOpacity: 0.5 })),
          new Plot({ region: { ...half, left: 0.5 }, margin: 8, aspect: 1 }).add(new NetworkMark({ nodes, links, strokeWidth: 2 })),
          new Plot({ region: { ...half, top: 0.5 }, margin: 8 }).add(
            new FunnelMark({ data: [90, 50, 20], names: ['Seen', 'Tried', 'Kept'], fills: [first, second, third] }),
          ),
          new Plot({ region: { ...half, left: 0.5, top: 0.5 }, margin: 8, projection: { startDegrees: -120, sweepDegrees: 240, innerRadius: 0.6 } }).add(
            new GaugeMark({ data: [80, 45], fills: [first, second], text: '80%' }),
          ),
        )
      },
    },
  ],
  [
    'regions',
    {
      title: 'Shapes, violins and a waterfall',
      build(canvas, [first, second, third]) {
        const random = createRandom(9)
        const groups = [4, 7].map(middle => Array.from({ length: 200 }, () => middle + (random() + random() + random() - 1.5) * 4))
        const square = [0, 0, 4, 0, 4, 4, 0, 4]
        const hole = [1, 1, 3, 1, 3, 3, 1, 3]

        canvas.add(
          new Plot({ region: { width: 0.34 }, aspect: 1, margin: 8 }).add(
            new ShapeMark({ shapes: [[[square, hole]], [[[5, 0, 9, 0, 7, 4]]]], fills: [first, second], stroke: third, strokeWidth: 3 }),
          ),
          new Plot({ x: ['A', 'B'], region: { left: 0.34, width: 0.33 } }).add(new AxesMark(), new ViolinMark({ data: groups, fills: [first, second] })),
          new Plot({ x: DAYS.slice(0, 5), region: { left: 0.67, width: 0.33 } }).add(
            new AxesMark(),
            new WaterfallMark({ data: [8, 4, -5, 2, 0], totals: [0, 4], total: first, falling: second, rising: third, format: String }),
          ),
        )
      },
    },
  ],
  [
    'keys',
    {
      title: 'Keys of your own',
      build(canvas, [first]) {
        canvas.add(
          new Plot({ x: [0, 6], y: [0, 10] }).add(
            new AxesMark(),
            new LineMark({ data: WAVE, stroke: first, width: 3 }),
            new WheelZoom({ axes: 'x', keys: 'z' }),
            new DragZoom({ keys: 'Shift' }),
            new KeyZoom({ zoomIn: 'i', zoomOut: 'o' }),
            new KeyPan(),
            new KeyReset({ press: 'r' }),
          ),
        )
      },
    },
  ],
]
