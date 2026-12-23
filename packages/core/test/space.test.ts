import { describe, expect, it, vi } from 'vitest'

import { OrbitView, PointSeries, toPointSeries } from '../src/index.js'

describe('OrbitView', () => {
  it('keeps the point under the pointer in place while it zooms', () => {
    const orbit = new OrbitView()

    orbit.panBy(0.1, -0.05)
    const [pointerX, pointerY] = [0.3, 0.2]
    const under = [(pointerX - orbit.panX) / orbit.zoom, (pointerY - orbit.panY) / orbit.zoom]

    orbit.zoomBy(2, pointerX, pointerY)
    expect((pointerX - orbit.panX) / orbit.zoom).toBeCloseTo(under[0]!)
    expect((pointerY - orbit.panY) / orbit.zoom).toBeCloseTo(under[1]!)
  })

  it('stops at its limits, and tells its listeners only of changes', () => {
    const orbit = new OrbitView({ minimumElevationDegrees: 0, maximumZoom: 4 })
    const listener = vi.fn()

    orbit.subscribe(listener)
    orbit.turnBy(0, -200)
    orbit.turnBy(0, -10)
    orbit.zoomBy(100)
    orbit.zoomBy(2)
    expect([orbit.elevationDegrees, orbit.zoom]).toEqual([0, 4])
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('always looks along three directions at right angles', () => {
    const { right, up, toward } = new OrbitView({ azimuthDegrees: 73, elevationDegrees: -41 }).directions
    const multiply = (first: readonly number[], second: readonly number[]): number => first.reduce((sum, value, i) => sum + value * second[i]!, 0)

    for (const direction of [right, up, toward]) expect(multiply(direction, direction)).toBeCloseTo(1)

    expect([multiply(right, up), multiply(up, toward), multiply(right, toward)].map(value => Math.abs(value))).toEqual([
      expect.closeTo(0),
      expect.closeTo(0),
      expect.closeTo(0),
    ])
  })

  it('goes back to where it started', () => {
    const orbit = new OrbitView({ azimuthDegrees: 10, elevationDegrees: 20 })

    orbit.turnBy(400, 30)
    orbit.zoomBy(3)
    orbit.panBy(1, 1)
    orbit.reset()
    expect(orbit).toMatchObject({ azimuthDegrees: 10, elevationDegrees: 20, zoom: 1, panX: 0, panY: 0 })
  })
})

describe('PointSeries', () => {
  it('forgets the oldest points of a stream, and what they reached', () => {
    const series = new PointSeries({ capacity: 4 })

    series.appendMany([100, 1, 2], [0, 0, 0], [0, 0, 0])
    expect(series.readRange('x')).toEqual([1, 100])
    series.appendMany([3, 4], [0, 0], [0, 0])
    expect([series.firstIndex, series.endIndex, series.length]).toEqual([1, 5, 4])
    expect(series.readRange('x')).toEqual([1, 4])
    expect(series.x[series.getSlot(4)]).toBe(4)
  })

  it('keeps the last points of a batch larger than its room', () => {
    const series = new PointSeries({ capacity: 2 })
    const values = [1, 2, 3, 4, 5]

    series.appendMany(values, values, values)
    expect([series.firstIndex, series.x[series.getSlot(3)], series.x[series.getSlot(4)]]).toEqual([3, 4, 5])
  })

  it('leaves gaps out of its range, and has none without points', () => {
    expect(new PointSeries({ x: [NaN, 2, 5], y: [NaN, NaN, NaN], z: [1, 1, 1] }).readRange('x')).toEqual([2, 5])
    expect(new PointSeries({ x: [], y: [], z: [] }).readRange('x')).toBeNull()
  })

  it('is the same for the same data', () => {
    const triples = [[1, 2, 3]] as const

    expect(toPointSeries(triples)).toBe(toPointSeries(triples))
    expect(toPointSeries(triples).z[0]).toBe(3)
  })

  it('says how to append to arrays, and that lengths differ', () => {
    expect(() => new PointSeries({ x: [1], y: [1], z: [1] }).append(1, 1, 1)).toThrow(/capacity/)
    expect(() => new PointSeries({ x: [1, 2], y: [1], z: [1] })).toThrow(/not 2, 1 and 1/)
  })
})
