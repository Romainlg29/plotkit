import { AxisView, Cursor, SampleSeries } from '@plotkit/core'
import { Raycaster, Vector3 } from 'three'
import { describe, expect, it, vi } from 'vitest'

import { AxisMark, CrosshairMark, GridMark, LineMark, Mark, Plot, type PlotFrame } from '../src/index.js'

class CountingMark extends Mark<{ data?: SampleSeries; layer?: number }> {
  updates = 0
  frame: PlotFrame | null = null

  override update(frame: PlotFrame): void {
    this.updates++
    this.frame = frame
  }

  protected override listSources() {
    return [this.options.data]
  }
}

const createPlot = (options: Partial<ConstructorParameters<typeof Plot>[0]> = {}): Plot => {
  const plot = new Plot({ x: [0, 100], y: [0, 10], ...options })

  plot.setSize(400, 200)
  plot.prepare()

  return plot
}

describe('places values', () => {
  it('in a cartesian plot, and back', () => {
    const plot = createPlot({ margin: { left: 50, bottom: 20 } })

    expect(plot.toPixels(0, 0)).toEqual([50, 180])
    expect(plot.toPixels(100, 10)).toEqual([400, 0])
    expect(plot.fromPixels(225, 90)).toEqual({ x: 50, y: 5, isInside: true, z: NaN, hit: null })
    expect(plot.fromPixels(10, 90).isInside).toBe(false)
  })

  it.each([
    ['clockwise from the top', {}, 90, [300, 100]],
    ['anticlockwise from the right', { startDegrees: 90, sweepDegrees: -360 }, 90, [200, 0]],
    ['over half a turn', { startDegrees: -90, sweepDegrees: 180 }, 180, [200, 0]],
  ])('in a polar plot, %s', (_name, projection, angle, expected) => {
    const plot = createPlot({ x: [0, 360], projection })
    const [x, y] = plot.toPixels(angle, 10)

    expect(x).toBeCloseTo(expected[0]!)
    expect(y).toBeCloseTo(expected[1]!)
    const back = plot.fromPixels(...plot.toPixels(angle, 5))

    expect(back.x).toBeCloseTo(angle)
    expect(back.y).toBeCloseTo(5)
    expect(back.isInside).toBe(true)
  })

  it('with units of equal length', () => {
    const { layout } = createPlot({ aspect: 1 })

    expect((layout.right - layout.left) / (layout.bottom - layout.top)).toBeCloseTo(10)
  })

  it('makes room for axes, and does not take it back while the view moves', () => {
    const plot = createPlot({ y: { domain: [0, 100_000] } }).add(new AxisMark({ edge: 'left' }), new AxisMark({ edge: 'bottom' }))

    plot.prepare()
    const { left, bottom } = plot.layout

    expect(left).toBeGreaterThan(20)
    expect(bottom).toBeLessThan(200)

    plot.y.setRange(0, 1)
    plot.prepare()
    expect(plot.layout.left).toBe(left)
  })
})

describe('draws only what changed', () => {
  it('updates one mark when its data changes and all of them when a view does', () => {
    const data = new SampleSeries({ capacity: 16 })
    const live = new CountingMark({ data })
    const still = new CountingMark({})
    const plot = createPlot().add(live, still)
    const listener = vi.fn()

    plot.prepare()
    plot.subscribe(listener)
    expect(plot.needsPrepare).toBe(false)

    data.append(1, 2)
    expect(listener).toHaveBeenCalledOnce()
    plot.prepare()
    expect([live.updates, still.updates]).toEqual([2, 1])

    plot.x.panBy(0.1)
    plot.x.setRange(0, 50)
    plot.prepare()
    expect([live.updates, still.updates]).toEqual([3, 2])
  })

  it('lets go of the sources of a removed mark', () => {
    const data = new SampleSeries({ capacity: 16 })
    const mark = new CountingMark({ data })
    const plot = createPlot().add(mark)

    plot.remove(mark)
    plot.prepare()
    data.append(1, 2)
    expect(plot.needsPrepare).toBe(false)
  })

  it('paints by layer, then in the order marks were added', () => {
    const [below, first, second] = [new CountingMark({ layer: -1 }), new CountingMark({}), new CountingMark({})]
    const plot = createPlot().add(first, second, below)

    plot.prepare()
    expect(below.renderOrder).toBeLessThan(first.renderOrder)
    expect(first.renderOrder).toBeLessThan(second.renderOrder)
  })
})

describe('setOptions', () => {
  it('keeps the view, and the zoom, when only the domain changes', () => {
    const plot = createPlot()
    const { x } = plot

    x.setRange(10, 20)
    plot.setOptions({ x: [0, 200] })
    expect(plot.x).toBe(x)
    expect([x.start, x.end]).toEqual([10, 20])
  })

  it('follows a shared view it is given, and no longer the one before', () => {
    const plot = createPlot()
    const previous = plot.x
    const shared = new AxisView({ domain: [0, 5] })

    plot.setOptions({ x: shared })
    plot.prepare()
    previous.setRange(1, 2)
    expect(plot.needsPrepare).toBe(false)
    shared.setRange(1, 2)
    expect(plot.needsPrepare).toBe(true)
  })

  it('moves crosshairs to another cursor', () => {
    const plot = createPlot().add(new CrosshairMark())
    const cursor = new Cursor()

    plot.setOptions({ cursor })
    plot.prepare()
    cursor.moveTo(5, 5, plot)
    expect(plot.needsPrepare).toBe(true)
  })
})

it('is hit by a ray through its rectangle', () => {
  const plot = createPlot()
  const raycaster = new Raycaster(new Vector3(200, 100, 50), new Vector3(0, 0, -1))

  plot.updateMatrixWorld()
  expect(raycaster.intersectObject(plot)).toMatchObject([{ distance: 50, point: { x: 200, y: 100, z: 0 } }])
  raycaster.set(new Vector3(500, 100, 50), new Vector3(0, 0, -1))
  expect(raycaster.intersectObject(plot)).toEqual([])
})

it('draws lines and grids without a GPU to test their geometry', () => {
  const line = new LineMark({ data: [1, Number.NaN, 3, 4] })
  const grid = new GridMark({ lines: 'x' })

  createPlot().add(line, grid).prepare()
  const segments = (mark: Mark<never>) => (mark.children[0] as unknown as { geometry: { instanceCount: number } }).geometry.instanceCount

  // The gap leaves one segment; ticks at 0, 20, 40, 60, 80 and 100 or fewer
  expect(segments(line as never)).toBe(1)
  expect(segments(grid as never)).toBeGreaterThan(2)
})
