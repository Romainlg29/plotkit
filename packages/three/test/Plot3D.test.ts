import { AxisView, Cursor, GridData, OrbitView, PointSeries } from '@plotkit/core'
import { describe, expect, it, vi } from 'vitest'

import {
  Axes3DMark,
  Bar3DMark,
  CompositeMark,
  Crosshair3DMark,
  Line3DMark,
  LineMark,
  type MarkOptions,
  Plot3D,
  type Plot3DOptions,
  Scatter3DMark,
  SurfaceMark,
} from '../src/index.js'

const LIMITS = { x: [0, 10], y: [0, 10], z: [0, 10] } as const

const createPlot = (options: Plot3DOptions = LIMITS): Plot3D => {
  const plot = new Plot3D({ ink: '#000000', ...options })

  plot.setSize(400, 300)

  return plot
}

describe('places values', () => {
  it('keeps the whole box in its area from any side', () => {
    const plot = createPlot({ ...LIMITS, perspective: 0.6 })

    for (const azimuthDegrees of [0, 45, 130, 270]) {
      for (const elevationDegrees of [-90, -20, 0, 35, 90]) {
        plot.orbit.turnTo(azimuthDegrees, elevationDegrees)
        plot.prepare()

        for (let corner = 0; corner < 8; corner++) {
          const [xPixels, yPixels, depth] = plot.layout.space.project(corner & 1, (corner >> 1) & 1, corner >> 2)

          // Corners may reach a little into the margins
          expect(xPixels).toBeGreaterThan(-20)
          expect(xPixels).toBeLessThan(420)
          expect(yPixels).toBeGreaterThan(-30)
          expect(yPixels).toBeLessThan(330)
          expect(Math.abs(depth)).toBeLessThan(1)
        }
      }
    }
  })

  it('draws x to the right, y away and z up, from the front', () => {
    const plot = createPlot({ ...LIMITS, orbit: { azimuthDegrees: 0, elevationDegrees: 20 } })

    plot.prepare()
    const [x, y] = plot.toPixels(5, 5, 5)

    expect(plot.toPixels(6, 5, 5)[0]).toBeGreaterThan(x)
    expect(plot.toPixels(5, 5, 6)[1]).toBeLessThan(y)
    expect(plot.layout.space.project(0.5, 0.4, 0.5)[2]).toBeGreaterThan(plot.layout.space.project(0.5, 0.5, 0.5)[2])
  })

  it('casts a ray through the places that show at a point', () => {
    const plot = createPlot()

    plot.orbit.zoomBy(3, 0.2, 0.1)
    plot.prepare()
    const { space } = plot.layout
    const [x, y] = space.project(0.2, 0.7, 0.4)
    const { near, far } = space.castRay(x, y)
    const part = (0.7 - near[1]) / (far[1] - near[1])

    expect(near[0] + (far[0] - near[0]) * part).toBeCloseTo(0.2)
    expect(near[2] + (far[2] - near[2]) * part).toBeCloseTo(0.4)
  })
})

describe('fits its axes', () => {
  it('to what the marks draw, heights too', () => {
    const plot = createPlot({}).add(new Bar3DMark({ data: new GridData({ columns: 3, rows: 2, values: [1, 2, 3, 4, 5, 6] }), barWidth: 1 }))

    plot.prepare()
    expect([plot.x.start, plot.x.end, plot.y.start, plot.y.end]).toEqual([-0.5, 2.5, -0.5, 1.5])
    expect(plot.z.start).toBe(0)
    expect(plot.z.end).toBeGreaterThanOrEqual(6)
  })

  it('to a surface that lies between its first and last columns', () => {
    const data = new GridData({ columns: 3, rows: 2, values: [1, 2, 3, 4, 5, 6] })
    const plot = createPlot({}).add(new SurfaceMark({ data, xRange: [-1, 1] }))

    plot.prepare()
    expect([plot.x.start, plot.x.end, plot.y.start, plot.y.end]).toEqual([-1, 1, 0, 1])
  })
})

describe('finds what is pointed at', () => {
  it('takes the nearest of two points that show at the same place', () => {
    const plot = createPlot({ ...LIMITS, perspective: 0, orbit: { azimuthDegrees: 0, elevationDegrees: 0 } })
    const mark = new Scatter3DMark({
      data: [
        [5, 9, 5],
        [5, 1, 5],
        [1, 1, 1],
      ],
    })

    plot.add(mark)
    plot.prepare()
    expect(plot.fromPixels(...plot.toPixels(5, 5, 5))).toEqual({ x: 5, y: 1, z: 5, isInside: true, hit: { mark, index: 1 } })
    expect(plot.fromPixels(1, 1)).toMatchObject({ isInside: false, hit: null })
  })

  it('numbers the points of a stream from the oldest it keeps', () => {
    const series = new PointSeries({ capacity: 4 })
    const plot = createPlot().add(new Scatter3DMark({ data: series }))

    for (let i = 0; i < 6; i++) series.append(i, i, i)

    plot.prepare()
    // 2, 3, 4 and 5 are left
    expect(plot.fromPixels(...plot.toPixels(4, 4, 4)).hit?.index).toBe(2)
  })

  it('reads a surface between its corners, and looks through its holes', () => {
    const data = new GridData({ columns: 3, rows: 2, values: [0, 5, NaN, 0, 5, NaN] })
    const plot = createPlot().add(new SurfaceMark({ data, xRange: [0, 10], yRange: [0, 10] }))

    plot.prepare()
    const point = plot.fromPixels(...plot.toPixels(2.5, 5, 2.5))

    expect([point.x, point.y, point.z]).toEqual([expect.closeTo(2.5, 1), expect.closeTo(5, 1), expect.closeTo(2.5, 1)])
    plot.orbit.turnTo(0, 90)
    plot.prepare()
    expect(plot.fromPixels(...plot.toPixels(8, 5, 0)).hit).toBeNull()
  })

  it('names the bar under the pointer', () => {
    const plot = createPlot({ x: ['a', 'b'], y: ['c', 'd'], z: [0, 10] })

    plot.add(new Bar3DMark({ data: new GridData({ columns: 2, rows: 2, values: [2, 4, 6, 8] }) }))
    plot.prepare()
    expect(plot.fromPixels(...plot.toPixels(1, 0, 4))).toMatchObject({ x: 1, y: 0, z: 4, hit: { index: 1 } })
  })

  it('only looks when someone follows the cursor, and not while a button is held', () => {
    const plot = createPlot().add(new Scatter3DMark({ data: [[5, 5, 5]] }))

    plot.prepare()
    const at = plot.toPixels(5, 5, 5)

    plot.pointAt(...at, false)
    expect(plot.cursor.active).toBe(false)
    plot.cursor.subscribe(() => {})
    plot.pointAt(...at, false)
    expect([plot.cursor.active, plot.cursor.z, plot.hit?.index]).toEqual([true, 5, 0])
    plot.pointAt(...at, true)
    expect([plot.cursor.active, plot.hit]).toEqual([false, null])
  })
})

describe('shares', () => {
  it('its orbit, its views and its cursor with other plots', () => {
    const [orbit, x, cursor] = [new OrbitView(), new AxisView({ domain: [0, 10] }), new Cursor()]
    const plots = [createPlot({ ...LIMITS, x, orbit, cursor }), createPlot({ ...LIMITS, x, orbit, cursor })]
    const invalidated = plots.map(plot => {
      const listener = vi.fn()

      plot.prepare()
      plot.subscribe(listener)

      return listener
    })

    orbit.turnBy(10)
    for (const listener of invalidated) expect(listener).toHaveBeenCalled()

    expect(plots[0]!.x).toBe(plots[1]!.x)
    expect(plots[0]!.orbit).toBe(plots[1]!.orbit)
  })
})

it('turns without writing the points again', () => {
  const mark = new Scatter3DMark({ data: { x: new Float32Array(1000), y: new Float32Array(1000), z: new Float32Array(1000) } })
  const plot = createPlot().add(mark)

  plot.prepare()
  const { geometry } = mark.children[0] as unknown as { geometry: { getAttribute(name: string): { version?: number; data?: { version: number } } } }
  const readVersion = (): number | undefined => geometry.getAttribute('center').data?.version ?? geometry.getAttribute('center').version
  const written = readVersion()

  plot.orbit.turnBy(30)
  plot.prepare()
  plot.z.zoomBy(2)
  plot.prepare()
  expect(readVersion()).toBe(written)
})

it('writes the axes on the sides away from the reader, as it turns', () => {
  const axes = new Axes3DMark({ x: 'Across', y: false, z: { title: 'Up', ticks: 3 } })
  const plot = createPlot().add(
    axes,
    new Crosshair3DMark(),
    new Line3DMark({
      data: [
        [0, 0, 0],
        [10, 10, 10],
      ],
    }),
  )

  for (const azimuthDegrees of [0, 90, 200, 310]) {
    plot.orbit.turnTo(azimuthDegrees)
    expect(() => plot.prepare()).not.toThrow()
  }
})

it('refuses marks for flat plots, and says which to use', () => {
  expect(() => createPlot().add(new LineMark({ data: [1, 2] }))).toThrow(/Line3DMark/)
})

it('resets the orbit and the heights with the rest', () => {
  const plot = createPlot()

  plot.orbit.turnBy(50)
  plot.z.zoomBy(2)
  plot.resetView()
  expect([plot.orbit.azimuthDegrees, plot.z.start, plot.z.end]).toEqual([30, 0, 10])
})

it('takes a mark made of others for space, and finds what is in it', () => {
  class PathMark extends CompositeMark<MarkOptions & { data: readonly (readonly [number, number, number])[] }> {
    protected readonly line = new Line3DMark({ data: this.options.data })
    protected readonly dots = new Scatter3DMark({ data: this.options.data })

    constructor(options: MarkOptions & { data: readonly (readonly [number, number, number])[] }) {
      super(options)
      this.compose(this.line, this.dots)
    }
  }

  const mark = new PathMark({
    data: [
      [0, 0, 0],
      [4, 4, 8],
    ],
  })
  const plot = createPlot({}).add(mark)

  plot.prepare()
  expect(plot.z.end).toBeGreaterThanOrEqual(8)
  expect(plot.fromPixels(...plot.toPixels(4, 4, 8)).hit).toEqual({ mark, index: 1 })
})
