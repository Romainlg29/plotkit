import { describe, expect, it } from 'vitest'

import {
  AxisView,
  BandWindow,
  createCategoryScale,
  createHistogram,
  createSlices,
  GridData,
  pickColumns,
  SampleSeries,
  stackLayers,
  summarizeBox,
  toSampleSeries,
  traceContour,
} from '../src/index.js'

describe('AxisView without a domain', () => {
  it('shows what every plot that uses it draws', () => {
    const view = new AxisView()
    const [first, second] = [{}, {}]

    view.fit(first, [0, 10])
    view.fit(second, [5, 20])
    expect(view.domain).toEqual([0, 20])
    view.fit(second, null)
    expect(view.domain).toEqual([0, 10])
    view.fit(first, null)
    expect(view.domain).toEqual([0, 10])
  })

  it('keeps the reader’s zoom as data grows, and stops fitting once given a domain', () => {
    const view = new AxisView()

    view.fit(view, [0, 10])
    view.setRange(2, 4)
    view.fit(view, [0, 100])
    expect([view.start, view.end]).toEqual([2, 4])
    view.setDomain([0, 50])
    view.fit(view, [0, 1])
    expect(view.domain).toEqual([0, 50])
  })
})

it('names categories, and skips some when there is no room', () => {
  const view = new AxisView({ scale: createCategoryScale(['a', 'b', 'c', 'd']) })

  expect(view.domain).toEqual([-0.5, 3.5])
  const all = view.scale.ticks(-0.5, 3.5, 5)

  expect(all.values.map(value => all.format(value))).toEqual(['a', 'b', 'c', 'd'])
  expect(view.scale.ticks(-0.5, 3.5, 1).values).toEqual([0, 2])
})

describe('data helpers', () => {
  it('reads columns once per list of rows', () => {
    const rows = [
      { day: new Date(10), load: 1, name: 'a' },
      { day: new Date(20), load: null, name: 'b' },
    ]
    const columns = pickColumns(rows, { x: 'day', y: 'load' })

    expect([...columns.x]).toEqual([10, 20])
    expect([...columns.y]).toEqual([1, Number.NaN])
    expect(pickColumns(rows, { x: 'day', y: 'load' })).toBe(columns)
  })

  it('stacks above zero and below it apart', () => {
    const [first, second, third] = stackLayers([
      [1, -1],
      [2, -2],
      [3, 4],
    ] as number[][])

    expect([...first!.base, ...first!.data.y]).toEqual([0, 0, 1, -1])
    expect([...second!.base, ...second!.data.y]).toEqual([1, -1, 3, -3])
    expect([...third!.base, ...third!.data.y]).toEqual([3, 0, 6, 4])
    expect(() => stackLayers([[1], [1, 2]])).toThrow('needs as many values')
  })

  it('counts values in ranges, the last one included', () => {
    expect(createHistogram([0, 1, 1, 2, 4], { bins: 2 })).toEqual({ x: [1, 3], y: [3, 2], binWidth: 2 })
    expect(createHistogram([0, 1, 9], { bins: 1, range: [0, 5] }).y).toEqual([2])
  })

  it('sums up values as a box', () => {
    expect(summarizeBox([4, 2, 3, 1, 100, Number.NaN])).toEqual({ low: 1, high: 4, lowerQuartile: 2, median: 3, upperQuartile: 4, outliers: [100] })
    expect(summarizeBox([])).toBeNull()
  })

  it('lays slices out from 0 to 1', () => {
    expect(createSlices([3, 0, 1]).map(({ start, end }) => [start, end])).toEqual([
      [0, 0.75],
      [0.75, 0.75],
      [0.75, 1],
    ])
  })
})

it('traces a closed line around a peak', () => {
  const grid = new GridData({ columns: 3, rows: 3, values: [0, 0, 0, 0, 2, 0, 0, 0, 0] })
  const ends = traceContour(grid, 1)

  expect(ends).toHaveLength(16)
  for (let i = 0; i < ends.length; i += 2) expect(Math.abs(ends[i]! - 1) + Math.abs(ends[i + 1]! - 1)).toBeCloseTo(0.5)
})

describe('BandWindow', () => {
  const views = { x: new AxisView({ domain: [0, 99_999] }), y: new AxisView({ domain: [-2, 2] }), pixels: 100 }

  it('keeps both edges of every bucket when there are more samples than pixels', () => {
    const upper = Float64Array.from({ length: 100_000 }, (_value, i) => (i === 50_123 ? 9 : 1))
    const lower = Float64Array.from({ length: 100_000 }, (_value, i) => (i === 70_456 ? -9 : -1))
    const band = new BandWindow()

    band.updateBand({ series: toSampleSeries(upper), base: toSampleSeries(lower), ...views })
    expect(band.count).toBeLessThan(2000)
    const highs = Array.from({ length: band.count }, (_value, i) => band.points[i * 2 + 1]! + band.originY)
    const lows = Array.from({ length: band.count }, (_value, i) => band.bases[i]! + band.originY)

    expect(Math.max(...highs)).toBe(9)
    expect(Math.min(...lows)).toBe(-9)
  })

  it('refuses a base that does not match', () => {
    const base = toSampleSeries([1])

    expect(() => new BandWindow().updateBand({ series: toSampleSeries([1, 2]), base, ...views })).toThrow('a y per sample')
  })
})

it('knows the range of a stream after old samples leave', () => {
  const series = new SampleSeries({ capacity: 4 })

  for (const y of [100, 1, 2, 3]) series.append(series.endIndex, y)

  expect(series.readYRange()).toEqual([1, 100])
  series.append(4, 4)
  expect(series.readYRange()).toEqual([1, 4])
  expect(series.readXRange()).toEqual([1, 4])
})
