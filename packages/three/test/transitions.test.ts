import { AxisView, GridData, SampleSeries } from '@plotkit/core'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { stubFrames } from '../../core/test/stubFrames.js'
import { BarMark, HeatmapMark, LabelMark, LineMark, PieMark, Plot, ScatterMark, TrendMark, VectorMark, WaterfallMark } from '../src/index.js'

const LINEAR = { seconds: 1, easing: 'linear' } as const

let frames: ReturnType<typeof stubFrames>

beforeEach(() => {
  frames = stubFrames()
})

afterEach(() => {
  frames.restore()
})

const showAt = (plot: Plot, milliseconds: number): void => {
  frames.show(milliseconds)
  plot.prepare()
}

const createPlot = (options = {}): Plot => {
  const plot = new Plot({ margin: 0, ...options })

  plot.setSize(400, 200)

  return plot
}

const readY = ({ series }: { series: SampleSeries }): number[] => Array.from({ length: series.length }, (_value, i) => series.getY(i))
const readX = ({ series }: { series: SampleSeries }): number[] => Array.from({ length: series.length }, (_value, i) => series.getX(i))

describe('a mark with a transition', () => {
  it('fits a trend and turns arrows on the way', () => {
    const trend = new TrendMark({ data: [0, 1, 2], transition: LINEAR })
    const vectors = new VectorMark({ data: { x: [1], y: [1], alongX: [2], alongY: [0] }, transition: LINEAR })
    const plot = createPlot().add(trend, vectors)

    plot.prepare()
    trend.setOptions({ data: [0, 3, 6] })
    vectors.setOptions({ data: { x: [1], y: [1], alongX: [0], alongY: [4] } })
    showAt(plot, 0)
    showAt(plot, 500)
    expect(trend.trend!.coefficients[1]).toBeCloseTo(2)
    expect(vectors.largestMagnitude).toBeCloseTo(Math.hypot(1, 2))
  })

  it('goes through what lies between, and ends on the very data it was given', () => {
    const mark = new LineMark({ data: [0, 10], transition: LINEAR })
    const data = [10, 30]
    const plot = createPlot().add(mark)

    plot.prepare()
    mark.setOptions({ data })
    expect(readY(mark)).toEqual([0, 10])
    showAt(plot, 0)
    showAt(plot, 500)
    expect(readY(mark)).toEqual([5, 20])
    showAt(plot, 1000)
    expect(mark.series).toBe(new LineMark({ data }).series)
    expect(frames.pending).toBe(0)
  })

  it('takes automatic axes along at the same pace', () => {
    const mark = new BarMark({ data: [4, 10], transition: LINEAR })
    const plot = createPlot().add(mark)

    plot.prepare()
    const before = plot.y.end

    mark.setOptions({ data: [4, 30] })
    plot.prepare()
    expect(plot.y.end).toBeCloseTo(before)
    showAt(plot, 0)
    showAt(plot, 500)
    expect(plot.y.end).toBeCloseTo((before + before * 3) / 2)
    showAt(plot, 1000)
    expect(plot.y.end).toBeCloseTo(before * 3)
  })
})

describe('data that changes on the way', () => {
  it('goes on from where it is when the data changes again', () => {
    const mark = new LineMark({ data: [0], transition: LINEAR })
    const plot = createPlot().add(mark)

    mark.setOptions({ data: [10] })
    showAt(plot, 0)
    showAt(plot, 500)
    mark.setOptions({ data: [0] })
    expect(readY(mark)).toEqual([5])
    showAt(plot, 600)
    showAt(plot, 1100)
    expect(readY(mark)).toEqual([2.5])
  })

  it('does not start over for an equal array or another option, as a component that renders again gives it', () => {
    const mark = new LineMark({ data: [0, 0, 0, 0, 0], transition: LINEAR })
    const plot = createPlot().add(mark)

    mark.setOptions({ data: [10, 10, 10, 10, 10] })
    showAt(plot, 0)
    showAt(plot, 500)
    mark.setOptions({ data: [10, 10, 10, 10, 10], stroke: '#ff0000' })
    showAt(plot, 750)
    expect(readY(mark)[0]).toBe(7.5)
    showAt(plot, 1000)
    expect(readY(mark)[0]).toBe(10)
    expect(frames.pending).toBe(0)
  })
})

describe('keys', () => {
  it('follow samples, and keep bars as wide while they pass each other', () => {
    const mark = new BarMark({ data: [5, 9], transition: { ...LINEAR, keys: ['Ann', 'Bob'] } })
    const plot = createPlot().add(mark)

    plot.prepare()
    const [left, right] = mark.readExtent().x!

    mark.setOptions({ data: [9, 7], transition: { ...LINEAR, keys: ['Bob', 'Ann'] } })
    showAt(plot, 0)
    expect([readX(mark), readY(mark)]).toEqual([
      [1, 0],
      [9, 5],
    ])
    showAt(plot, 500)
    expect(readX(mark)).toEqual([0.5, 0.5])
    const [middleLeft, middleRight] = mark.readExtent().x!

    expect(middleRight - middleLeft).toBeCloseTo(right - left - 1)
  })
})

describe('what was not there before', () => {
  it('grows new bars from their base, and shows new points at once', () => {
    const bars = new BarMark({ data: [5], base: 1, transition: LINEAR })
    const points = new ScatterMark({ data: [5], transition: LINEAR })
    const plot = createPlot().add(bars, points)

    bars.setOptions({ data: [5, 9] })
    points.setOptions({ data: [6, 9] })
    showAt(plot, 0)
    showAt(plot, 500)
    expect(readY(bars)).toEqual([5, 5])
    expect(readY(points)).toEqual([5.5, 9])
  })

  it('grows from nothing at first when asked, on axes that stand still', () => {
    const mark = new BarMark({ data: [4, 8], transition: { ...LINEAR, appear: true } })
    const plot = createPlot().add(mark)

    plot.prepare()
    const { end } = plot.y

    expect(readY(mark)).toEqual([0, 0])
    showAt(plot, 0)
    showAt(plot, 500)
    expect(readY(mark)).toEqual([2, 4])
    expect(plot.y.end).toBe(end)
  })
})

describe('what does not move', () => {
  it('closes a gap at once, and opens one at once', () => {
    const mark = new LineMark({ data: [NaN, 2], transition: LINEAR })

    createPlot().add(mark)
    mark.setOptions({ data: [4, NaN] })
    // Nothing is left to move
    expect(readY(mark)).toEqual([4, NaN])
    expect(frames.pending).toBe(0)
  })

  it('leaves streams, and changes without a transition, as they are', () => {
    const stream = new SampleSeries({ capacity: 8 })
    const mark = new LineMark({ data: [1, 2], transition: LINEAR })
    const plain = new LineMark({ data: [1, 2] })

    createPlot().add(mark, plain)
    mark.setOptions({ data: stream })
    plain.setOptions({ data: [3, 4] })
    expect(mark.series).toBe(stream)
    expect(readY(plain)).toEqual([3, 4])
    expect(frames.pending).toBe(0)
  })

  it('arrives when it is taken off its plot', () => {
    const mark = new LineMark({ data: [0], transition: LINEAR })
    const plot = createPlot().add(mark)

    mark.setOptions({ data: [10] })
    plot.remove(mark)
    expect(readY(mark)).toEqual([10])
    expect(frames.pending).toBe(0)
  })
})

describe('other marks', () => {
  it('moves slices, labels and the cells of a grid', () => {
    const pie = new PieMark({ data: [1, 1], transition: LINEAR })
    const labels = new LabelMark({ labels: [{ text: 'a', x: 0, y: 0 }], transition: LINEAR })
    const first = new GridData({ columns: 1, rows: 2, values: [0, NaN] })
    const heatmap = new HeatmapMark({ data: first, transition: LINEAR })
    const plot = createPlot({ y: new AxisView({ domain: [0, 2] }) }).add(pie, labels, heatmap)

    pie.setOptions({ data: [3, 1] })
    labels.setOptions({ labels: [{ text: 'b', x: 10, y: 4 }] })
    heatmap.setOptions({ data: new GridData({ columns: 1, rows: 2, values: [8, 6] }) })
    showAt(plot, 0)
    showAt(plot, 500)
    expect(pie.slices[0]!.fraction).toBeCloseTo(2 / 3)
    expect(labels['options'].labels).toEqual([{ text: 'b', x: 5, y: 2 }])
    expect([heatmap.readValue(0.5, 0.5), heatmap.readValue(0.5, 1.5)]).toEqual([4, 6])
  })

  it('writes the values it goes to, not those between', () => {
    const texts = new Set<number>()
    const mark = new WaterfallMark({ data: [10, 5], format: value => String(texts.add(value).size), transition: LINEAR })
    const plot = createPlot().add(mark)

    mark.setOptions({ data: [20, 5] })
    showAt(plot, 0)
    showAt(plot, 500)
    showAt(plot, 1000)
    expect([...texts]).toEqual([10, 5, 20])
  })
})
