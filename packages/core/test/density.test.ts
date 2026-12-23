import { describe, expect, it } from 'vitest'

import { AxisView, DensityGrid, SampleSeries } from '../src/index.js'

const SIZE = { width: 100, height: 100, cellSize: 5 }

const createViews = () => ({ x: new AxisView({ domain: [0, 100], clamp: false }), y: new AxisView({ domain: [0, 1] }) })
const sum = (counts: Uint32Array): number => counts.reduce((total, count) => total + count, 0)

describe('DensityGrid', () => {
  it('counts the samples in each cell, and leaves out those without a place', () => {
    const grid = new DensityGrid()
    const series = new SampleSeries({ x: [2, 3, 52, 1e6, 4], y: [0.51, 0.52, 0.1, 0.5, Number.NaN] })

    expect(grid.update({ series, ...createViews(), ...SIZE })).toBe(true)
    expect(grid.getCount(2.5, 0.525)).toBe(2)
    expect(grid.getCount(52, 0.12)).toBe(1)
    expect(grid.getCount(1e6, 0.5)).toBe(0)
    expect(grid.largest).toBe(2)
    expect(sum(grid.counts)).toBe(3)
  })

  it('counts again only when the view leaves the grid or cells are far from their size', () => {
    const grid = new DensityGrid()
    const { x, y } = createViews()
    const series = new SampleSeries({ y: new Float32Array(200).fill(0.5) })
    const update = (): boolean => grid.update({ series, x, y, ...SIZE })

    update()
    x.panBy(0.4)
    expect(update()).toBe(false)
    x.zoomBy(1.3)
    expect(update()).toBe(false)
    x.zoomBy(1.2)
    expect(update()).toBe(true)
    expect(update()).toBe(false)
    x.panBy(1)
    expect(update()).toBe(true)
  })

  it('takes away what a stream forgets, as if it had counted everything again', () => {
    const { x, y } = createViews()
    const series = new SampleSeries({ capacity: 256 })
    const live = new DensityGrid()

    for (let batch = 0; batch < 12; batch++) {
      const times = Array.from({ length: 70 }, (_value, i) => ((batch * 70 + i) * 37) % 130)

      series.appendMany(
        times,
        times.map(time => (time % 11) / 11),
      )
      live.update({ series, x, y, ...SIZE })
      const whole = new DensityGrid()

      whole.update({ series, x, y, ...SIZE })
      expect([...live.counts]).toEqual([...whole.counts])
      expect(live.largest).toBe(whole.largest)
    }

    series.clear()
    live.update({ series, x, y, ...SIZE })
    expect(live.largest).toBe(0)
  })
})
