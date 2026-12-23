import { describe, expect, it } from 'vitest'

import { AxisView, SampleSeries, SeriesWindow, toSampleSeries } from '../src/index.js'

const CAPACITY = 4096
const y = new AxisView({ domain: [-1, 2] })
const readWave = (index: number): number => (index % 97 === 0 ? Number.NaN : Math.sin(index / 50) + ((index * 7919) % 1000) / 2000)

const countFrom = (start: number, length: number): Float64Array => Float64Array.from({ length }, (_value, i) => start + i)

describe('a live SampleSeries', () => {
  it('has the same levels of detail whatever the size of the batches', () => {
    const batched = new SampleSeries({ capacity: CAPACITY })
    const single = new SampleSeries({ capacity: CAPACITY })
    let sent = 0

    for (const series of [batched, single]) {
      series.append(-1, 0)
      series.readPyramid()
    }

    for (const size of [1, 31, 32, 500, 3, 4096, 77, 9000, 1000]) {
      const x = countFrom(sent, size)
      const values = Float64Array.from(x, readWave)

      batched.appendMany(x, values)
      for (let i = 0; i < size; i++) single.append(x[i]!, values[i]!)

      sent += size
      expect([batched.firstIndex, batched.endIndex]).toEqual([single.firstIndex, single.endIndex])
      expect(batched.readPyramid()!.levels).toEqual(single.readPyramid()!.levels)
    }
  })

  it('draws in order of x, and knows its extremes, wherever the oldest sample lies in its bucket', () => {
    const series = new SampleSeries({ capacity: CAPACITY })
    const x = new AxisView({ domain: [0, CAPACITY], clamp: false })
    const window = new SeriesWindow()

    series.appendMany(countFrom(0, 5000), new Float32Array(5000))
    series.readPyramid()
    for (let sent = 5000; sent < 5600; sent += 7) {
      // The highest one is the oldest kept at some point, in a bucket that the newest ones overwrite
      series.appendMany(countFrom(sent, 7), new Float32Array(7).fill(sent === 5000 ? 5 : 0))
      x.setRange(series.firstIndex, series.endIndex)
      window.update({ series, x, y, pixels: 100 })
      for (let i = 1; i < window.count; i++) expect(window.points[i * 2]!).toBeGreaterThan(window.points[i * 2 - 2]!)
    }

    series.appendMany(countFrom(5602, 3500), new Float32Array(3500))
    expect(series.firstIndex).toBeGreaterThan(5000)
    expect(series.firstIndex).toBeLessThan(5007)
    expect(series.readYRange()).toEqual([0, 5])
  })

  it('reads arrays written to in place again after touch', () => {
    const values = new Float32Array(100_000)
    const series = new SampleSeries({ y: values })

    expect(series.readYRange()).toEqual([0, 0])
    values[70_001] = 9
    series.touch()
    expect(series.readYRange()).toEqual([0, 9])
  })
})

describe('a SeriesWindow that keeps places', () => {
  it('writes only what was appended, and holds what writing everything would', () => {
    const series = new SampleSeries({ capacity: CAPACITY })
    const x = new AxisView({ domain: [0, 20_000], clamp: false })
    const window = new SeriesWindow()
    const request = { series, x, y, pixels: 800, keepsPlaces: true }
    let sent = 0

    for (const size of [3000, 900, 600, 10, 5000, 1]) {
      for (let i = 0; i < size; i++, sent++) series.append(sent, readWave(sent))

      expect(window.update(request)).toBe(true)
      expect(window.writtenTo - window.writtenFrom).toBe(Math.min(size, CAPACITY))
      expect(window.count).toBe(series.length)
      for (let index = series.firstIndex; index < series.endIndex; index++) {
        const slot = series.getSlot(index)

        expect(window.points[slot * 2]! + window.originX).toBeCloseTo(index, 2)
        expect(window.points[slot * 2 + 1]).toBe(Math.fround(readWave(index) - window.originY))
      }

      expect(window.update(request)).toBe(false)
    }
  })

  it('writes everything again after a clear or a touch', () => {
    const series = new SampleSeries({ capacity: 16 })
    const window = new SeriesWindow()
    const request = { series, x: new AxisView({ domain: [0, 10] }), y, pixels: 100, keepsPlaces: true }

    series.appendMany([1, 2, 3], [0, 0, 0])
    window.update(request)
    series.clear()
    series.appendMany([5, 6], [1, 1])
    window.update(request)
    expect([window.count, window.writtenFrom, window.points[0]! + window.originX]).toEqual([2, 0, 5])
    series.touch()
    expect(window.update(request)).toBe(true)
    expect(window.writtenFrom).toBe(0)
  })
})

describe('the values of samples', () => {
  it('come with the samples appended, and leave with them', () => {
    const series = new SampleSeries({ capacity: 4096 })

    expect(series.hasValues).toBe(false)
    series.append(0, 1)
    series.append(1, 1, 900)
    expect(series.getValue(0)).toBeNaN()
    expect(series.readValueRange()).toEqual([900, 900])

    const count = 5000

    series.appendMany(
      Float64Array.from({ length: count }, (_value, i) => i + 2),
      new Float32Array(count),
      Float64Array.from({ length: count }, (_value, i) => (i === 4000 ? -7 : i % 50)),
    )
    expect(series.readValueRange()).toEqual([-7, 49])
    expect(series.getValue(4002)).toBe(-7)
    series.appendMany(
      Float64Array.from({ length: 4096 }, (_value, i) => i + 9000),
      new Float32Array(4096),
      new Float32Array(4096).fill(3),
    )
    expect(series.readValueRange()).toEqual([3, 3])
  })

  it('has one for each sample', () => {
    expect(() => new SampleSeries({ y: [1, 2], values: [1] })).toThrow(/values has 1 values and y has 2/)
    expect(toSampleSeries({ x: [1], y: [2], values: [8] }).getValue(0)).toBe(8)
  })
})
