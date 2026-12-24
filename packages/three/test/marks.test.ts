import { AxisView, createBusinessTimeScale, GridData, KeyZoom, toSampleSeries, WheelZoom } from '@plotkit/core'
import { describe, expect, it } from 'vitest'

import {
  AreaMark,
  AxesMark,
  BarMark,
  BoxPlotMark,
  CandlestickMark,
  ContourMark,
  ErrorBarMark,
  HeatmapMark,
  LineMark,
  type Mark,
  PieMark,
  Plot,
  type PlotOptions,
  RuleMark,
  ScatterMark,
  SegmentMark,
} from '../src/index.js'

const show = (options: PlotOptions, ...marks: Mark[]): Plot => {
  const plot = new Plot(options).add(...marks)

  plot.setSize(400, 200)
  plot.prepare()

  return plot
}

describe('a business time axis', () => {
  it('shows the bars at both of its ends whole', () => {
    const DAY = 86_400_000
    // Monday 21 December 2026: half of its bar lies on the Sunday that is left out
    const monday = Date.UTC(2026, 11, 21)
    const scale = createBusinessTimeScale({ timeZone: 'utc' })
    const { x } = show({ x: { scale } }, new BarMark({ data: { x: [0, 1, 2].map(day => monday + day * DAY), y: [1, 2, 3] } }))

    expect(x.toFraction(monday)).toBeCloseTo(0.4 / 2.8, 3)
    expect(x.toFraction(monday + 2 * DAY)).toBeCloseTo(2.4 / 2.8, 3)
  })
})

describe('a plot without x or y', () => {
  it('fits what its marks draw, with room above', () => {
    const plot = show({}, new LineMark({ data: { x: [10, 30], y: [2, 12] } }), new RuleMark({ y: 500 }))

    expect(plot.x.domain).toEqual([10, 30])
    expect(plot.y.domain).toEqual([1.5, 12.5])
  })

  it('leaves no room under zero, and follows new data', () => {
    const line = new LineMark({ data: [0, 10] })
    const plot = show({}, line)

    expect(plot.y.domain).toEqual([0, 10.5])
    line.setOptions({ data: [0, 100, 50] })
    plot.prepare()
    expect(plot.x.domain).toEqual([0, 2])
    expect(plot.y.domain).toEqual([0, 105])
  })

  it('counts a mark on another view for that view only', () => {
    const y = new AxisView()
    const plot = show({}, new LineMark({ data: [0, 1] }), new LineMark({ data: [0, 1000], yView: y }))

    expect(plot.y.domain[1]).toBeCloseTo(1.05)
    expect(y.domain[1]).toBeCloseTo(1050)
    plot.dispose()
  })

  it('shows names in a row', () => {
    const plot = show({ x: ['Mon', 'Tue'] }, new BarMark({ data: [3, 4] }))
    const { x } = plot

    expect(x.domain).toEqual([-0.5, 1.5])
    plot.setOptions({ y: [0, 9] })
    expect(plot.x).toBe(x)
  })
})

describe('extents', () => {
  const grid = new GridData({ columns: 2, rows: 3, values: [1, 2, 3, 4, 5, 6] })

  it.each<[string, Mark, readonly number[] | null, readonly number[] | null]>([
    ['bars', new BarMark({ data: [3, 4], barWidth: 1 }), [-0.5, 1.5], [0, 4]],
    ['bars across', new BarMark({ data: [3, 4], barWidth: 1, direction: 'across' }), [0, 4], [-0.5, 1.5]],
    ['ranges', new BarMark({ data: [3, 4], base: [2, 1], barWidth: [1, 3] }), [-0.5, 2.5], [1, 4]],
    ['areas', new AreaMark({ data: [3, 4], base: [2, 1] }), [0, 1], [1, 4]],
    ['segments', new SegmentMark({ data: { x: [1, 2], y: [3, 3], toY: [5, 9] } }), [1, 2], [3, 9]],
    ['error bars', new ErrorBarMark({ data: { x: [1, 2], low: [0, 1], high: [5, 6] } }), [1, 2], [0, 6]],
    ['pies', new PieMark({ data: [1, 2] }), [0, 1], [0, 1]],
    ['heatmaps', new HeatmapMark({ data: grid }), [0, 2], [0, 3]],
    ['contours', new ContourMark({ data: grid, xRange: [0, 10] }), [0, 10], [0, 3]],
    ['no data', new LineMark({ data: [] }), null, null],
  ])('of %s', (_name, mark, x, y) => {
    const extent = mark.readExtent()

    expect(extent?.x ?? null).toEqual(x)
    expect(extent?.y ?? null).toEqual(y)
  })

  it('of candles and boxes take in their lines and outliers', () => {
    const candles = new CandlestickMark({ data: { x: [0, 1], open: [5, 6], high: [9, 8], low: [1, 5], close: [6, 5] } })
    const boxes = new BoxPlotMark({ data: [[1, 2, 3, 4, 100]] })

    expect(candles.readExtent()?.y).toEqual([1, 9])
    expect(candles.readExtent()?.x).toEqual([-0.4, 1.4])
    expect(boxes.readExtent()?.y).toEqual([1, 100])
  })
})

describe('marks made of others', () => {
  it('draw again when one part changes, and give their data up when removed', () => {
    const data = toSampleSeries([1, 2])
    const axes = new AxesMark({ x: 'Time' })
    const plot = show({ x: [0, 1], y: [0, 1] }, axes)
    const before = plot.layout.bottom

    axes.setOptions({ x: '' })
    axes.setOptions({ x: {} })
    plot.setOptions({})
    plot.prepare()
    expect(plot.layout.bottom).toBeGreaterThan(before)
    expect(plot.needsPrepare).toBe(false)
    plot.remove(axes)
    plot.prepare()
    axes.setOptions({ grid: 'x' })
    expect(plot.needsPrepare).toBe(false)
    expect(data.length).toBe(2)
  })

  it('say which list is too short', () => {
    expect(() => show({}, new BarMark({ data: [1, 2, 3], base: [1] }))).toThrow('base needs a value per bar')
  })
})

describe('curves and symbols', () => {
  it('draws every curve and symbol without a GPU error in what they write', () => {
    for (const curve of ['linear', 'step', 'smooth'] as const) {
      const plot = show({}, new LineMark({ data: [1, 5, Number.NaN, 2, 8], curve }), new AreaMark({ data: [1, 5, 2, 8, 1], base: [0, 1, 0, 1, 0], curve }))

      expect(plot.children.every(child => child.visible)).toBe(true)
    }

    for (const symbol of ['triangle', 'cross', 'dash'] as const) expect(show({}, new ScatterMark({ data: [1, 2], symbol })).children).toHaveLength(1)
  })
})

it('finds the slice at a place around a pie', () => {
  const pie = new PieMark({ data: [1, 3] })

  const findAt = (x: number, y = 0.5) => pie.findPart({ x, y, xPixels: 0, yPixels: 0 })

  expect([findAt(0.1), findAt(0.5), findAt(2), findAt(0.1, 1.2)]).toEqual([0, 1, null, null])
})

it('replaces the default interactions with those added', () => {
  const plot = new Plot()
  const zoom = new WheelZoom({ keys: 'Shift' })

  expect(plot.interactions).toHaveLength(4)
  plot.add(zoom, new KeyZoom())
  expect(plot.interactions).toHaveLength(2)
  plot.remove(zoom)
  expect(plot.interactions).toHaveLength(1)
  plot.setOptions({ interactive: false })
  expect(plot.interactions).toHaveLength(0)
})
