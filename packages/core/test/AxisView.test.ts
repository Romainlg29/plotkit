import { describe, expect, it, vi } from 'vitest'

import { AxisView, logarithmicScale } from '../src/index.js'

describe('AxisView', () => {
  it('keeps the value under the anchor in place while zooming', () => {
    const view = new AxisView({ domain: [0, 100] })

    view.zoomBy(4, 0.25)
    expect(view.fromFraction(0.25)).toBeCloseTo(25)
    expect(view.end - view.start).toBeCloseTo(25)
  })

  it('stays inside the domain when clamped, whichever way the domain runs', () => {
    const upwards = new AxisView({ domain: [0, 10] })
    const downwards = new AxisView({ domain: [10, 0] })

    for (const view of [upwards, downwards]) {
      view.zoomBy(2)
      view.panBy(5)
      expect(view.end).toBeCloseTo(view.domain[1])
      expect(Math.abs(view.end - view.start)).toBeCloseTo(5)
      view.panBy(-50)
      expect(view.start).toBeCloseTo(view.domain[0])
    }
  })

  it('does not zoom out past the domain or in past the limit', () => {
    const view = new AxisView({ domain: [0, 10], maximumZoom: 10 })

    view.zoomBy(0.01, 0.9)
    expect([view.start, view.end]).toEqual([0, 10])
    view.zoomBy(1e9)
    expect(view.zoom).toBeCloseTo(10)
  })

  it('pans freely when not clamped', () => {
    const view = new AxisView({ domain: [0, 10], clamp: false })

    view.panBy(3)
    expect([view.start, view.end]).toEqual([30, 40])
  })

  it('follows a new domain while it shows everything, and stays in place while zoomed', () => {
    const view = new AxisView({ domain: [0, 10] })

    view.setDomain([0, 20])
    expect(view.end).toBe(20)
    view.setRange(5, 6)
    view.setDomain([0, 40])
    expect([view.start, view.end]).toEqual([5, 6])
  })

  it('zooms a logarithmic axis by ratios', () => {
    const view = new AxisView({ domain: [1, 10_000], scale: logarithmicScale })

    view.zoomBy(2)
    expect(view.start).toBeCloseTo(10)
    expect(view.end).toBeCloseTo(1000)
    expect(() => new AxisView({ domain: [0, 10], scale: logarithmicScale })).toThrow(/no place on a logarithmic scale/)
  })

  it('tells its listeners only when it moved', () => {
    const view = new AxisView({ domain: [0, 10] })
    const listener = vi.fn<() => void>()
    const stop = view.subscribe(listener)

    view.panBy(1)
    expect(listener).not.toHaveBeenCalled()
    view.setRange(1, 2)
    stop()
    view.reset()
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
