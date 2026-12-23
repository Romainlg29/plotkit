import { AxisView, SampleGroups, SampleSeries } from '@plotkit/core'
import type { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Object3D } from 'three'
import { describe, expect, it } from 'vitest'

import { BarMark, type BarMarkOptions, CandlestickMark, Plot } from '../src/index.js'

const COUNT = 100_000
const values = Float32Array.from({ length: COUNT }, (_value, i) => 1 + ((i * 7919) % 1000) / 1000)

/** The corners of the bars a mesh draws: from x, from y, to x, to y. */
const readCorners = (mesh: Object3D): number[][] => {
  const geometry = (mesh as Mesh).geometry as InstancedBufferGeometry
  const { array } = geometry.getAttribute('corners') as InstancedBufferAttribute

  return Array.from({ length: geometry.instanceCount }, (_value, i) => [...array.slice(i * 4, i * 4 + 4)])
}

const show = (options: BarMarkOptions) => {
  const mark = new BarMark(options)
  const plot = new Plot({ margin: 0, ink: '#000000' }).add(mark)

  plot.setSize(800, 200)
  plot.prepare()

  return { mark, plot, read: () => readCorners(mark.children[0]!) }
}

describe('SampleGroups', () => {
  it('holds each sample once, with the extremes of its group', () => {
    const series = new SampleSeries({ y: values })
    const view = new AxisView({ domain: [0, COUNT] })
    const groups = new SampleGroups()
    const request = { series, view, length: 800, mergeBelow: 1 }

    view.setRange(30_000, 50_000)
    expect(groups.update(request)).toBe(true)
    expect(groups.size).toBe(32)
    let next = -1

    for (let group = 0; group < groups.count; group++) {
      groups.select(group)
      if (next >= 0) expect(groups.first).toBe(next)

      const part = values.subarray(groups.first, groups.last + 1)

      expect(values[groups.lowest]).toBe(Math.min(...part))
      expect(values[groups.highest]).toBe(Math.max(...part))
      next = groups.last + 1
    }

    view.panBy(0.3)
    expect(groups.update(request)).toBe(false)
    view.panBy(0.5)
    expect(groups.update(request)).toBe(true)
  })

  it('keeps up with a stream that forgets', () => {
    const series = new SampleSeries({ capacity: 8192 })
    const view = new AxisView({ domain: [0, 1], clamp: false })
    const groups = new SampleGroups()

    for (let batch = 0; batch < 9; batch++) {
      const times = Array.from({ length: 1500 }, (_value, i) => batch * 1500 + i)

      series.appendMany(
        times,
        times.map(time => values[time]!),
      )
      view.setRange(series.getX(series.firstIndex), series.getX(series.endIndex - 1))
      groups.update({ series, view, length: 100, mergeBelow: 1 })
      for (let group = 0; group < groups.count; group++) {
        groups.select(group)
        expect(values[groups.highest]).toBe(Math.max(...values.subarray(groups.first, groups.last + 1)))
      }
    }
  })
})

describe('more bars than pixels', () => {
  it('are as high as the highest of each pixel, and come apart when zoomed in', () => {
    const { plot, read } = show({ data: values })
    const merged = read()

    expect(merged.length).toBeLessThan(1000)
    expect(merged[3]![3]).toBeCloseTo(Math.max(...values.subarray(384, 512)))
    plot.x.setRange(0, 100)
    plot.prepare()
    expect(read()[7]).toEqual([expect.closeTo(6.6), 0, expect.closeTo(7.4), values[7]])
    expect(read().length).toBeLessThan(300)
  })

  it('reach both ways from the base, and take the colour of the furthest', () => {
    const data = Float32Array.from({ length: 8192 }, (_value, i) => (i % 16 === 3 ? -5 : 2))
    const fills = Array.from(data, value => (value < 0 ? '#ff0000' : '#0000ff'))
    const { mark, read } = show({ data, fills })

    expect(read()[0]!.slice(1, 2)).toEqual([-5])
    expect(read()[0]![3]).toBe(2)
    const colors = ((mark.children[0] as Mesh).geometry.getAttribute('color') as InstancedBufferAttribute).array

    expect([...colors.slice(0, 4)]).toEqual([255, 0, 0, 255])
  })

  it('stay apart when asked to, with widths of their own or without an order', () => {
    expect(show({ data: values.subarray(0, 4000), mergeBelow: 0 }).read()).toHaveLength(4000)
    expect(show({ data: values.subarray(0, 4000), barWidth: new Float32Array(4000).fill(1) }).read()).toHaveLength(4000)
    expect(show({ data: { x: [3, 1, 2], y: [1, 2, 3] } }).read()).toHaveLength(3)
  })
})

describe('more candles than pixels', () => {
  const close = values.map((value, i) => value + Math.sin(i / 900) * 5)
  const open = close.map((_value, i) => close[Math.max(0, i - 1)]!)
  const data = { x: Array.from(values, (_value, i) => i), open, high: close.map(value => value + 1), low: close.map(value => value - 1), close }

  it('become candles of longer periods, and the axes still fit all of them', () => {
    const mark = new CandlestickMark({ data })
    const plot = new Plot({ margin: 0, ink: '#000000' }).add(mark)

    plot.setSize(800, 200)
    plot.prepare()
    expect(plot.needsPrepare).toBe(false)
    expect(plot.x.domain[1]).toBeCloseTo(COUNT - 1 + 0.4)
    const bodies = readCorners(mark.children[2]!.children[0]!)

    expect(bodies.length).toBeLessThan(500)
    // From the first open to the last close of 256 periods
    expect(bodies[1]![1]).toBeCloseTo(open[256]!)
    expect(bodies[1]![3]).toBeCloseTo(close[511]!)
    plot.x.setRange(1000, 1050)
    plot.prepare()
    expect(readCorners(mark.children[2]!.children[0]!).length).toBeLessThan(120)
  })
})
