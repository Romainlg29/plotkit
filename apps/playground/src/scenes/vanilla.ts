import { AxisView, createDefaultInteractions, createTimeScale, GridData, inferno, logarithmicScale, SampleSeries, viridis } from '@plotkit/core'
import {
  AreaMark,
  AxisMark,
  BandMark,
  BarMark,
  CandlestickMark,
  ColorBarMark,
  CrosshairMark,
  DensityMark,
  GridMark,
  HeatmapMark,
  LabelMark,
  LineMark,
  Plot,
  type PlotCanvas,
  PolarAxisMark,
  PolygonMark,
  RuleMark,
  ScatterMark,
} from '@plotkit/three'

import { chartScenes } from './charts.ts'
import { LollipopMark, RingMark } from './customMarks.ts'
import { createClusters, createField, createSignal } from './data.ts'
import { scienceScenes } from './science.ts'
import { spaceScenes } from './space.ts'

export interface VanillaScene {
  title: string
  build(canvas: PlotCanvas, colors: readonly [string, string, string]): void
}

const HOUR = 3_600_000

export const vanillaScenes: ReadonlyMap<string, VanillaScene> = new Map<string, VanillaScene>([
  [
    'line',
    {
      title: 'A million samples',
      build(canvas, [first]) {
        const series = new SampleSeries({ y: createSignal(1_000_000), start: 0, step: 0.001 })
        const plot = new Plot({ x: [0, 1000], y: [-1.5, 2.5] })

        plot.add(
          ...createDefaultInteractions({ axes: 'x' }),
          new GridMark(),
          new LineMark({ data: series, stroke: first }),
          new AxisMark({ edge: 'bottom', title: 'Time (s)' }),
          new AxisMark({ edge: 'left', title: 'Amplitude' }),
          new CrosshairMark({ lines: 'x' }),
        )
        canvas.add(plot)
      },
    },
  ],
  [
    'area',
    {
      title: 'Area, threshold and time',
      build(canvas, [first, second]) {
        const start = Date.UTC(2026, 2, 1)
        const x = Array.from({ length: 145 }, (_value, i) => start + (i * HOUR) / 6)
        const load = x.map((_value, i) => 40 + 30 * Math.sin((i - 40) / 22) + 6 * Math.sin(i / 3))
        const plot = new Plot({ x: { domain: [start, start + 24 * HOUR], scale: createTimeScale('utc') }, y: [0, 100] })

        plot.add(
          new GridMark({ lines: 'y' }),
          new BandMark({ x: [start + 9 * HOUR, start + 17 * HOUR], fill: second }),
          new AreaMark({ data: { x, y: load }, fill: first, opacity: 0.5, baseOpacity: 0.03 }),
          new LineMark({ data: { x, y: load }, stroke: first, width: 2 }),
          new RuleMark({ y: 70, dash: [6, 4], opacity: 0.6 }),
          new LabelMark({ labels: [{ text: 'Limit', x: start + HOUR / 2, y: 70, offset: [0, -9], align: 'left' }], size: 12 }),
          new AxisMark({ edge: 'bottom' }),
          new AxisMark({ edge: 'left', format: value => `${value}%` }),
        )
        canvas.add(plot)
      },
    },
  ],
  [
    'scatter',
    {
      title: 'Fifty thousand points',
      build(canvas, [first, , third]) {
        const plot = new Plot({ x: [0, 100], y: [0, 100] })

        plot.add(
          new GridMark(),
          new ScatterMark({ data: createClusters(50_000), radius: 1.6, fill: first, opacity: 0.35 }),
          new ScatterMark({ data: { x: [35, 65], y: [40, 62] }, radius: 7, fill: third, stroke: 'white', strokeWidth: 2, symbol: 'diamond' }),
          new AxisMark({ edge: 'bottom' }),
          new AxisMark({ edge: 'left' }),
        )
        canvas.add(plot)
      },
    },
  ],
  [
    'values',
    {
      title: 'Coloured and filtered by a number',
      build(canvas, [first]) {
        const { x, y } = createClusters(20_000)
        const values = x.map((value, i) => Math.hypot(value - 50, y[i]! - 50))

        canvas.add(
          new Plot({ x: [0, 100], y: [0, 100], region: { width: 0.5 } }).add(
            new ScatterMark({ data: { x, y, values }, radius: 2, ramp: ['#257de0', '#f47230'], filterRange: [10, 60] }),
          ),
          new Plot({ x: [0, 100], y: [0, 100], region: { left: 0.5, width: 0.5 } }).add(
            new ScatterMark({ data: { x, y }, values, radius: 2, ramp: viridis, valueRange: [0, 40] }),
            new ScatterMark({ data: { x: [10, 50, 90], y: [95, 95, 95], values: [1, 2, 3] }, radius: 6, fill: first, filterRange: [2, 3] }),
          ),
        )
      },
    },
  ],
  [
    'density',
    {
      title: 'How many points in each place',
      build(canvas, colors) {
        const data = createClusters(200_000)
        const positive = { x: data.x.map(value => Math.max(1, value)), y: data.y }

        canvas.add(
          new Plot({ x: [0, 100], y: [0, 100], region: { width: 0.5 } }).add(new DensityMark({ data, ramp: [colors[0], colors[1]] })),
          new Plot({ x: { domain: [1, 100], scale: logarithmicScale }, y: [100, 0], region: { left: 0.5, width: 0.5 } }).add(
            new DensityMark({ data: positive, cellSize: 6 }),
          ),
        )
      },
    },
  ],
  [
    'many-bars',
    {
      title: 'More bars and candles than pixels',
      build(canvas, [first, second]) {
        const y = createSignal(200_000)
        const close = Array.from(y, (value, i) => value + i / 40_000)
        const data = {
          x: close.map((_value, i) => i),
          open: close.map((_value, i) => close[Math.max(0, i - 1)]!),
          high: close.map(value => value + 0.1),
          low: close.map(value => value - 0.1),
          close,
        }

        canvas.add(
          new Plot({ x: [0, 200_000], y: [-1.5, 1.5], region: { height: 0.3 } }).add(new BarMark({ data: y, fill: first })),
          new Plot({ x: [0, 200_000], y: [-1.5, 1.5], region: { top: 0.3, height: 0.3 } }).add(new BarMark({ data: y, fill: second, opacity: 0.5 })),
          new Plot({ x: [0, 200_000], y: [-2, 7], region: { top: 0.6, height: 0.4 } }).add(
            new CandlestickMark({ data, rising: first, falling: second, mergeBelow: 6 }),
          ),
        )
      },
    },
  ],
  [
    'color-bars',
    {
      title: 'What colours stand for',
      build(canvas) {
        const data = createClusters(100_000)
        const grid = new GridData({ columns: 60, rows: 40, values: createField(60, 40) })
        const faded = new LineMark({ data: createSignal(200), width: 3 })

        faded.fadeTo(0.8)
        canvas.add(
          new Plot({ region: { width: 0.5 } }).add(
            new HeatmapMark({ data: grid, ramp: inferno }),
            new AxisMark({ edge: 'left' }),
            new ColorBarMark({ title: 'Load (kW)' }),
          ),
          new Plot({ region: { left: 0.5, width: 0.5, height: 0.6 } }).add(
            new DensityMark({ data }),
            new AxisMark({ edge: 'bottom' }),
            new ColorBarMark({ edge: 'bottom', title: 'Points' }),
            new ColorBarMark({ edge: 'left', ramp: ['#257de0', '#f47230'], valueRange: [-1, 1] }),
          ),
          new Plot({ region: { left: 0.5, width: 0.5, top: 0.6, height: 0.4 } }).add(faded, new LineMark({ data: createSignal(200, 5) })),
        )
      },
    },
  ],
  [
    'stream',
    {
      title: 'A stream of points',
      build(canvas, [first, second]) {
        const points = createClusters(20_000)
        const size = 8192
        const stream = new SampleSeries({ capacity: size })
        const plot = new Plot({ x: [0, 100], y: [0, 100] }).add(new ScatterMark({ data: stream, radius: 2.5, fill: first }))
        let sent = 0
        const step = (): void => {
          const end = Math.min(points.x.length, sent + 900)

          stream.appendMany(points.x.subarray(sent, end), points.y.subarray(sent, end))
          sent = end
          if (sent < points.x.length) requestAnimationFrame(step)
          // Any point of the stream in the wrong place is one that this does not cover
          else plot.add(new ScatterMark({ data: { x: points.x.slice(-size), y: points.y.slice(-size) }, radius: 3.5, fill: second }))
        }

        canvas.add(plot)
        step()
      },
    },
  ],
  [
    'bars',
    {
      title: 'Bars on a logarithmic scale',
      build(canvas, [first, second]) {
        const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        const plot = new Plot({ x: [-0.5, 6.5], y: { domain: [1, 10_000], scale: logarithmicScale }, interactive: false })

        plot.add(
          new GridMark({ lines: 'y' }),
          new BarMark({ data: [120, 340, 90, 2200, 800, 40, 12], barWidth: 0.36, offset: -0.2, fill: first, cornerRadius: 4 }),
          new BarMark({ data: [60, 510, 150, 900, 1900, 75, 30], barWidth: 0.36, offset: 0.2, fill: second, cornerRadius: 4 }),
          new AxisMark({ edge: 'bottom', ticks: 7, format: value => names[value] ?? '' }),
          new AxisMark({ edge: 'left' }),
        )
        canvas.add(plot)
      },
    },
  ],
  [
    'heatmap',
    {
      title: 'Heatmap',
      build(canvas) {
        const plot = new Plot({ x: [0, 10], y: [0, 5] })
        const data = new GridData({ columns: 256, rows: 128, values: createField(256, 128) })

        plot.add(
          new HeatmapMark({ data, xRange: [0, 10], yRange: [0, 5], valueRange: [-1, 1.6], ramp: viridis, interpolation: 'linear' }),
          new AxisMark({ edge: 'bottom', title: 'x (km)' }),
          new AxisMark({ edge: 'left', title: 'y (km)' }),
        )
        canvas.add(plot)
      },
    },
  ],
  [
    'polar',
    {
      title: 'Polar',
      build(canvas, [first, second, third]) {
        const angles = Array.from({ length: 361 }, (_value, i) => i)
        const lobe = (center: number, width: number) => angles.map(angle => 6 + 40 * Math.exp(-((((angle - center + 540) % 360) - 180) ** 2) / width))
        const plot = new Plot({ x: [0, 360], y: [0, 50], projection: {} })

        plot.add(
          new HeatmapMark({
            data: new GridData({ columns: 72, rows: 25, values: createField(72, 25) }),
            xRange: [180, 270],
            yRange: [10, 50],
            valueRange: [-1, 1.6],
            ramp: inferno,
          }),
          new GridMark({ xTicks: 8, yTicks: 5 }),
          new AreaMark({ data: { x: angles, y: lobe(40, 700) }, fill: first }),
          new LineMark({ data: { x: angles, y: lobe(40, 700) }, stroke: first, width: 2 }),
          new LineMark({ data: { x: angles, y: lobe(120, 300) }, stroke: second, width: 2 }),
          new RuleMark({ y: 40, stroke: third, dash: [5, 4] }),
          new PolarAxisMark({ xTicks: 8, yTicks: 5 }),
        )
        canvas.add(plot)
      },
    },
  ],
  [
    'shapes',
    {
      title: 'Shapes and labels',
      build(canvas, [first, second, third]) {
        const plot = new Plot({ x: [0, 20], y: [0, 10], aspect: 1 })
        const star = Array.from({ length: 10 }, (_value, i): [number, number] => {
          const radius = i % 2 === 0 ? 3.6 : 1.5
          const angle = (i / 10) * Math.PI * 2 + Math.PI / 2

          return [5 + Math.cos(angle) * radius, 5 + Math.sin(angle) * radius]
        })

        plot.add(
          new GridMark(),
          new PolygonMark({ data: star, fill: first, opacity: 0.3 }),
          new LineMark({ data: star, closed: true, stroke: first, width: 2 }),
          new LineMark({ data: { x: [10, 12, 14, 15, 16, 18], y: [2, 8, 2, Number.NaN, 2, 8] }, stroke: second, width: 10, opacity: 0.5 }),
          new LineMark({ data: { x: [10, 19], y: [9.2, 9.2] }, stroke: third, width: 3, dash: [10, 6] }),
          new LabelMark({
            labels: [
              { text: 'Étoile', x: 5, y: 5, weight: 600, size: 15 },
              { text: 'مرحبا', x: 12, y: 5, size: 18 },
              { text: '日本語', x: 17, y: 5, size: 18 },
            ],
          }),
          new AxisMark({ edge: 'bottom' }),
          new AxisMark({ edge: 'left' }),
        )
        canvas.add(plot)
      },
    },
  ],
  [
    'custom',
    {
      title: 'Marks of your own',
      build(canvas, [first, second]) {
        const plot = new Plot({ x: [0, 10], y: [0, 10] })

        plot.add(
          new GridMark(),
          new LollipopMark({ x: [1, 2, 3, 4, 5, 6, 7, 8, 9], y: [3, 5, 4, 7, 9, 6, 8, 4, 2], color: first }),
          new RingMark({ centers: [5, 9, 7, 8], radius: 11, color: second }),
          new AxisMark({ edge: 'bottom' }),
          new AxisMark({ edge: 'left' }),
        )
        canvas.add(plot)
      },
    },
  ],
  [
    'shared',
    {
      title: 'Two plots, one view',
      build(canvas, [first, second]) {
        const x = new AxisView({ domain: [0, 100] })
        const top = new Plot({ x, y: [-1.5, 2.5], region: { height: 0.5 }, margin: { left: 48, right: 16 } })
        const bottom = new Plot({ x, y: [-1.5, 2.5], region: { top: 0.5 }, margin: { left: 48, right: 16 }, cursor: top.cursor })

        for (const [plot, stroke, seed] of [
          [top, first, 3],
          [bottom, second, 4],
        ] as const) {
          plot.add(
            new GridMark(),
            new LineMark({ data: new SampleSeries({ y: createSignal(20_000, seed), start: 0, step: 0.005 }), stroke }),
            new AxisMark({ edge: 'left' }),
            new CrosshairMark(),
          )
        }

        bottom.add(new AxisMark({ edge: 'bottom' }))
        canvas.add(top, bottom)
      },
    },
  ],
  ...chartScenes,
  ...scienceScenes,
  ...spaceScenes,
])
