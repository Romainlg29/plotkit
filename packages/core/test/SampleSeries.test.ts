import { describe, expect, it } from 'vitest'

import { AxisView, SampleSeries, SeriesWindow, toSampleSeries } from '../src/index.js'

const createNoise = (length: number): Float32Array => {
  let seed = 7

  return Float32Array.from({ length }, () => {
    seed = (seed * 16_807) % 2_147_483_647

    return seed / 2_147_483_647
  })
}

/** The lowest and highest y among a window's points. */
const readExtremes = (window: SeriesWindow): [number, number] => {
  const values = Array.from({ length: window.count }, (_value, i) => window.points[i * 2 + 1]! + window.originY)

  return [Math.min(...values), Math.max(...values)]
}

describe('SampleSeries', () => {
  it('finds samples by x', () => {
    const series = new SampleSeries({ x: [0, 1, 1, 4], y: [5, 6, 7, 8] })

    expect(series.findIndexAt(1)).toBe(1)
    expect(series.findNearest(2.4)).toBe(2)
    expect(series.findNearest(99)).toBe(3)
    expect(new SampleSeries({ y: [1, 2, 3], start: 10, step: 5 }).findNearest(16)).toBe(1)
    expect(new SampleSeries({ x: [3, 1], y: [0, 0] }).findNearest(1)).toBeNull()
  })

  it('forgets the oldest samples of a stream, and keeps its extremes right', () => {
    const series = new SampleSeries({ capacity: 2048 })
    const values = createNoise(9001)

    values[8000] = 50
    values[100] = -50
    for (let i = 0; i < 3000; i++) series.append(i, values[i]!)

    expect(series.readYRange()![0]).toBeGreaterThanOrEqual(0)
    for (let i = 3000; i < values.length; i++) series.append(i, values[i]!)

    const kept = values.slice(-2048)

    expect(series.length).toBe(2048)
    expect(series.getX(series.firstIndex)).toBe(9001 - 2048)
    expect(series.readYRange()).toEqual([Math.min(...kept), 50])
  })

  it('says how to fix a wrong series', () => {
    expect(() => new SampleSeries({ x: [1], y: [1, 2] })).toThrow(/x has 1 values and y has 2/)
    expect(() => new SampleSeries({ y: [1] }).append(1, 2)).toThrow(/Make one with new SampleSeries\(\{ capacity \}\)/)
  })

  it('makes one series per array', () => {
    const pairs = [
      [0, 1],
      [2, 3],
    ] as const

    expect(toSampleSeries(pairs)).toBe(toSampleSeries(pairs))
    expect(toSampleSeries(pairs).getX(1)).toBe(2)
  })
})

describe('SeriesWindow', () => {
  const y = new AxisView({ domain: [-60, 60] })

  it('draws a million samples from a few points per pixel and keeps every spike', () => {
    const values = createNoise(1_000_000)

    values[123_456] = 40
    values[654_321] = -40
    const window = new SeriesWindow()

    window.update({ series: new SampleSeries({ y: values }), x: new AxisView({ domain: [0, 1e6] }), y, pixels: 1000 })
    expect(window.count).toBeLessThanOrEqual(4100)
    expect(readExtremes(window)).toEqual([-40, 40])
  })

  it('writes nothing again while the view stays near', () => {
    const series = new SampleSeries({ y: createNoise(100_000) })
    const x = new AxisView({ domain: [0, 100_000] })
    const window = new SeriesWindow()
    const request = { series, x, y, pixels: 500 }

    x.setRange(50_000, 51_000)
    expect(window.update(request)).toBe(true)
    x.panBy(0.2)
    x.zoomBy(1.05)
    expect(window.update(request)).toBe(false)
    x.panBy(2)
    expect(window.update(request)).toBe(true)
  })

  it('keeps a microsecond apart on a date from 2026', () => {
    const start = 1_770_000_000_000
    const series = new SampleSeries({ x: Float64Array.from({ length: 5000 }, (_value, i) => start + i / 256), y: createNoise(5000) })
    const x = new AxisView({ domain: [start, start + 20] })
    const window = new SeriesWindow()

    x.setRange(start + 10, start + 10.1)
    window.update({ series, x, y, pixels: 1000 })
    const steps = Array.from({ length: window.count - 3 }, (_value, i) => window.points[(i + 2) * 2]! - window.points[(i + 1) * 2]!)

    for (const step of steps) expect(step).toBeCloseTo(1 / 256, 6)
  })

  it('gives the same extremes for a stream that wrapped around as for its samples', () => {
    const series = new SampleSeries({ capacity: 4096 })
    const values = createNoise(10_000)

    // Builds the levels before the stream wraps
    series.append(0, 0)
    series.readPyramid()
    for (let i = 1; i < values.length; i++) series.append(i, values[i]!)

    const window = new SeriesWindow()

    window.update({ series, x: new AxisView({ domain: [0, 10_000] }), y, pixels: 300 })
    const [low, high] = readExtremes(window)

    expect(low).toBeCloseTo(Math.min(...values.slice(-4096)), 5)
    expect(high).toBeCloseTo(Math.max(...values.slice(-4096)), 5)
  })

  it('keeps gaps, and draws unsorted samples whole and in order', () => {
    const window = new SeriesWindow()
    const x = new AxisView({ domain: [0, 3] })

    window.update({ series: new SampleSeries({ y: [1, Number.NaN, 2] }), x, y, pixels: 100 })
    expect(window.points[3]).toBeNaN()
    window.update({ series: new SampleSeries({ x: [0, 3, 1], y: [1, 1, 1] }), x, y, pixels: 1 })
    expect([0, 1, 2].map(i => window.points[i * 2]! + window.originX)).toEqual([0, 3, 1])
  })
})
