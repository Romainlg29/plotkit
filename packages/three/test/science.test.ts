import { GridData, logarithmicScale, sampleVectorField, SampleSeries, viridis } from '@plotkit/core'
import { describe, expect, it } from 'vitest'

import { type Mark, Plot, type PlotOptions, StreamlineMark, TrendMark, VectorMark } from '../src/index.js'
import type { ArrowMesh } from '../src/marks/ArrowMesh.js'
import type { StrokeMesh } from '../src/marks/StrokeMesh.js'

const show = (options: PlotOptions, ...marks: Mark[]): Plot => {
  const plot = new Plot({ margin: 0, ...options }).add(...marks)

  plot.setSize(400, 200)
  plot.prepare()

  return plot
}

const AREA = { xRange: [0, 4], yRange: [0, 2] } as const

describe('TrendMark', () => {
  it('fits the samples, and draws as far as it is told to', () => {
    const mark = new TrendMark({ data: { x: [1, 2, 3], y: [2, 4, 6] }, xRange: [0, 10] })
    const plot = show({}, mark)

    expect(mark.trend?.coefficients[1]).toBeCloseTo(2)
    expect(plot.x.domain).toEqual([0, 10])
    expect(plot.y.domain![1]).toBeGreaterThan(20)
  })

  it('follows a stream, and counts its shade for the axes only when it shows', () => {
    const data = new SampleSeries({ capacity: 64 })
    const mark = new TrendMark({ data })

    data.appendMany([0, 1, 2, 3], [0, 1.5, 1.5, 3])
    const plot = show({}, mark)
    const top = plot.y.domain![1]

    mark.setOptions({ confidence: 0.99 })
    plot.prepare()
    expect(plot.y.domain![1]).toBeGreaterThan(top + 1)
    data.append(4, 40)
    plot.prepare()
    expect(mark.trend!.predict(4)).toBeGreaterThan(10)
  })

  it('draws nothing of one sample', () => {
    const mark = new TrendMark({ data: [3] })

    show({}, mark)
    expect(mark.trend).toBeNull()
  })
})

describe('VectorMark', () => {
  const data = { x: [1, 3], y: [1, 1], alongX: [3, 0], alongY: [4, -1] }

  it('finds the arrow whose shaft is near the pointer', () => {
    const plot = show({ x: [0, 4], y: [0, 2] }, new VectorMark({ data, length: 50 }))

    // Up and to the right from 100, 100; the axes make both units 100 pixels
    expect(plot.fromPixels(130, 60).hit?.index).toBe(0)
    // Down from 300, 100, and a fifth as long
    expect(plot.fromPixels(300, 108).hit?.index).toBe(1)
    expect(plot.fromPixels(300, 140).hit).toBeNull()
  })

  it('draws all as long when asked to, and those as strong as a given one', () => {
    const plot = show({ x: [0, 4], y: [0, 2] }, new VectorMark({ data, length: 50, lengths: 'equal' }))

    expect(plot.fromPixels(300, 140).hit?.index).toBe(1)
    const other = show({ x: [0, 4], y: [0, 2] }, new VectorMark({ data, length: 50, fullMagnitude: 1 }))

    expect(other.fromPixels(300, 140).hit?.index).toBe(1)
  })

  it('leaves out arrows without a place or a length', () => {
    const mark = new VectorMark({ data: { x: [1, 2, 3], y: [1, 1, Number.NaN], alongX: [1, 0, 1], alongY: [0, 0, 1] } })

    show({ x: { domain: [1, 10], scale: logarithmicScale } }, mark)
    const { geometry } = mark.children[0] as ArrowMesh

    expect([...geometry.getAttribute('magnitude').array].slice(0, 3)).toEqual([1, 0, 0])
    expect(() => show({}, new VectorMark({ data: { ...data, alongX: [1] } }))).toThrow(/alongX/)
  })

  it('says what its colours stand for', () => {
    const mark = new VectorMark({ data, ramp: viridis })

    expect(mark.colorScale?.range).toEqual([0, 5])
    expect(mark.readParts().readPart(0)).toMatchObject({ x: 1, y: 1, values: [{ value: 5 }, { value: 3 }, { value: 4 }] })
  })
})

describe('StreamlineMark', () => {
  it('traces a field once, and again when its grids change', () => {
    const [alongX, alongY] = [1, 0].map(value => new GridData({ columns: 2, rows: 2, values: [value, value, value, value] })) as [GridData, GridData]
    const mark = new StreamlineMark({ field: { alongX, alongY }, ...AREA, density: 5 })
    const plot = show({}, mark)
    const readStroke = () => mark.children.at(-1) as StrokeMesh
    const first = readStroke()

    expect(plot.x.domain).toEqual([0, 4])
    plot.x.setRange(1, 2)
    plot.prepare()
    expect(readStroke()).toBe(first)
    alongX.setValues([0, 0, 0, 0])
    alongY.setValues([1, 1, 1, 1])
    plot.prepare()
    expect(readStroke()).not.toBe(first)
  })

  it('has a line for each step of its ramp, and its range', () => {
    const mark = new StreamlineMark({ field: x => [1 + x, 0], ...AREA, density: 5, ramp: viridis })

    show({}, mark)
    expect(mark.colorScale!.range[0]).toBeCloseTo(1, 0)
    expect(mark.colorScale!.range[1]).toBeCloseTo(5, 0)
    expect(sampleVectorField(x => [x, 0], { ...AREA, columns: 2, rows: 1 }).alongX).toEqual(Float64Array.of(1, 3))
  })
})
