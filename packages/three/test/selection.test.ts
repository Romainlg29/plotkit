import { AxisView, ClickSelect, DragSelect, InteractionController, LassoSelect, type PickedParts, PointSeries, SampleSeries } from '@plotkit/core'
import { describe, expect, it, vi } from 'vitest'

import { AreaMark, BarMark, CandlestickMark, LineMark, type Mark, Plot, Plot3D, Scatter3DMark, type Scatter3DMarkOptions, ScatterMark } from '../src/index.js'
import type { PlotMesh, PlotMesh3D } from '../src/nodes/index.js'

/** 100 pixels for 10 values each way, y going up. */
const createPlot = (...marks: Mark[]): Plot => {
  const plot = new Plot({ x: [0, 10], y: [0, 10], margin: 0, ink: '#000000' }).add(...marks)

  plot.setSize(100, 100)
  plot.prepare()

  return plot
}

const readAlphas = (mark: Mark, count: number): number[] => {
  const { array } = (mark.children[0] as PlotMesh).geometry.getAttribute('color')

  return Array.from({ length: count }, (_value, i) => array[i * 4 + 3]!)
}

it('finds the nearest line, between its samples too, and which of two', () => {
  const [low, high] = [new LineMark({ data: { x: [0, 10], y: [2, 2] } }), new LineMark({ data: { x: [0, 10], y: [4, 4] } })]
  const plot = createPlot(low, high)

  expect(plot.fromPixels(30, 75).hit).toEqual({ mark: low, index: 0 })
  expect(plot.fromPixels(70, 65).hit).toEqual({ mark: high, index: 1 })
  expect(plot.fromPixels(50, 20).hit).toBeNull()
})

it('follows the corners of a stepped line, leaves out gaps, and takes a view of its own', () => {
  const stepped = new LineMark({ data: { x: [0, 10], y: [0, 10] }, curve: 'step' })
  const broken = new LineMark({ data: { x: [0, 5, 10], y: [5, Number.NaN, 5] } })
  const onRight = new LineMark({ data: { x: [0, 10], y: [50, 50] }, yView: new AxisView({ domain: [0, 100] }) })

  expect(createPlot(stepped).fromPixels(50, 50).hit).toBeNull()
  expect(createPlot(stepped).fromPixels(50, 98).hit).toMatchObject({ mark: stepped })
  expect(createPlot(broken).fromPixels(50, 50).hit).toBeNull()
  expect(createPlot(onRight).fromPixels(50, 45).hit).toMatchObject({ mark: onRight })
})

it('prefers a line over what it crosses only when the pointer is on it', () => {
  const bars = new BarMark({ data: { x: [5], y: [10] }, barWidth: 10 })
  const line = new LineMark({ data: { x: [0, 10], y: [5, 5] } })
  const plot = createPlot(bars, line)

  expect(plot.fromPixels(50, 52).hit?.mark).toBe(line)
  expect(plot.fromPixels(50, 60).hit?.mark).toBe(bars)
})

it('finds bars, up and across, from their base to their end', () => {
  const up = createPlot(new BarMark({ data: { x: [2, 4], y: [5, 8] }, base: [3, 0], barWidth: 1 }))

  expect(up.fromPixels(20, 60).hit?.index).toBe(0)
  expect(up.fromPixels(20, 80).hit).toBeNull()
  expect(up.fromPixels(30, 60).hit).toBeNull()
  expect(up.fromPixels(44, 30).hit?.index).toBe(1)

  const across = createPlot(new BarMark({ data: { x: [2, 4], y: [5, 8] }, direction: 'across' }))

  expect(across.fromPixels(70, 60).hit?.index).toBe(1)
  expect(across.fromPixels(70, 80).hit).toBeNull()
})

it('finds the tallest of the bars that share a pixel, and an area under its edge', () => {
  const y = new Float32Array(10_000).fill(1)

  y[5003] = 9
  const plot = createPlot(new BarMark({ data: { x: Float32Array.from(y, (_value, i) => i / 1000), y } }))
  const area = createPlot(new AreaMark({ data: { x: [0, 10], y: [0, 10] } }))

  expect(plot.fromPixels(50, 20).hit?.index).toBe(5003)
  expect(plot.fromPixels(55, 20).hit).toBeNull()
  expect(area.fromPixels(80, 50).hit?.index).toBe(1)
  expect(area.fromPixels(20, 50).hit).toBeNull()
})

it('finds a candle on its wick', () => {
  const data = { x: [2, 4], open: [4, 5], high: [8, 9], low: [1, 3], close: [5, 4] }

  expect(createPlot(new CandlestickMark({ data, rising: '#00ff00', falling: '#ff0000' })).fromPixels(40, 15).hit?.index).toBe(1)
  expect(createPlot(new CandlestickMark({ data, rising: '#00ff00', falling: '#ff0000' })).fromPixels(40, 5).hit).toBeNull()
})

it('gives what is inside an outline, mark by mark, but not what is filtered or out of view', () => {
  const data = { x: [1, 2, 8, 12], y: [1, 2, 8, 2], values: [1, 5, 5, 5] }
  const points = new ScatterMark({ data, filterRange: [2, 9] })
  const line = new LineMark({ data: { x: [1, 9], y: [1, 9] } })
  const plot = createPlot(points, line)

  expect(plot.findInside([0, 100, 0, 70, 150, 70, 150, 100])).toEqual([
    { mark: points, indices: [1] },
    { mark: line, indices: [0] },
  ])
  expect(plot.findInside([0, 0, 5, 0, 5, 5])).toEqual([])
})

it('selects in space', () => {
  const points = new Scatter3DMark({ data: { x: [0, 1], y: [0, 1], z: [0, 1] }, fill: '#000000' })
  const plot = new Plot3D({ x: [0, 1], y: [0, 1], z: [0, 1], ink: '#000000' }).add(points)

  plot.setSize(200, 200)
  plot.prepare()
  const [x, y] = plot.toPixels(1, 1, 1)

  expect(plot.findInside([x - 5, y - 5, x + 5, y - 5, x + 5, y + 5, x - 5, y + 5])).toEqual([{ mark: points, indices: [1] }])
})

it('selects and points at nothing beyond the walls of a 3D plot, which is not drawn', () => {
  const points = new Scatter3DMark({ data: { x: [0.5, 0.5, 2], y: [0.5, 0.5, 0.5], z: [0.5, 1.3, 0.5] }, fill: '#000000' })
  const plot = new Plot3D({ x: [0, 1], y: [0, 1], z: [0, 1], orbit: { elevationDegrees: 89 }, ink: '#000000' }).add(points)

  plot.setSize(200, 200)
  plot.prepare()

  expect(plot.findInside([-500, -500, 700, -500, 700, 700, -500, 700])).toEqual([{ mark: points, indices: [0] }])
  // From above, the second is in front of the first
  expect(plot.fromPixels(...plot.toPixels(0.5, 0.5, 0.5)).hit?.index).toBe(0)
})

it('finds the same with an index as without, flat and in space', () => {
  const [x, y, z] = [1, 2, 3].map(step => Float64Array.from({ length: 3000 }, (_value, i) => (Math.sin(i * step * 1.7) + 1) / 2)) as [
    Float64Array,
    Float64Array,
    Float64Array,
  ]
  const outline = [30, 40, 90, 35, 100, 80, 50, 90]
  const read = (isIndexed: boolean): unknown[] => {
    const flat = new ScatterMark({ data: new SampleSeries({ x, y }) })
    const cloud = new Scatter3DMark({ data: new PointSeries({ x, y, z }) })

    if (isIndexed) {
      flat.series.buildIndex()
      cloud.series.buildIndex()
    }

    return [
      new Plot({ x: [0, 1], y: [0, 1], margin: 0, ink: '#000000' }).add(flat),
      new Plot3D({ x: [0.1, 1], y: [0, 1], z: [0, 0.8], ink: '#000000' }).add(cloud),
    ].flatMap(plot => {
      plot.setSize(200, 200)
      plot.prepare()
      const hits = [40, 70, 100, 130].map(place => plot.fromPixels(place, place + 7).hit?.index)

      return [hits, plot.findInside(outline).map(({ indices }) => indices)]
    })
  }

  expect(read(true)).toEqual(read(false))
})

describe('a scatter in space', () => {
  const data = { x: [0.2, 0.5, 0.8], y: [0.5, 0.5, 0.5], z: [0.2, 0.5, 0.8] }
  const show = (options: Partial<Scatter3DMarkOptions>): { plot: Plot3D; points: Scatter3DMark } => {
    const points = new Scatter3DMark({ data, fill: '#000000', ...options })
    const plot = new Plot3D({ x: [0, 1], y: [0, 1], z: [0, 1], ink: '#000000' }).add(points)

    plot.setSize(200, 200)
    plot.prepare()

    return { plot, points }
  }
  const all = [-500, -500, 700, -500, 700, 700, -500, 700]

  it('fades the points not selected, behind the others, and shows them again', () => {
    const { plot, points } = show({ selected: [1] })
    const [main, others] = points.children as [PlotMesh, PlotMesh]

    expect(readAlphas(points, 3)).toEqual([38, 255, 38])
    expect([others.visible, others.material.transparent, main.material.transparent]).toEqual([true, true, false])
    points.setOptions({ selected: null })
    plot.prepare()
    expect(readAlphas(points, 3)).toEqual([255, 255, 255])
    expect(others.visible).toBe(false)
  })

  it('keeps those of a stream selected by their numbers, as it forgets the oldest', () => {
    const stream = new PointSeries({ capacity: 4 })

    stream.appendMany([0, 0, 0], [0, 0, 0], [0, 0, 0])
    const { plot, points } = show({ data: stream, selected: [2] })

    stream.appendMany([0, 0, 0], [0, 0, 0], [0, 0, 0])
    plot.prepare()
    // Slots 0 and 1 hold 4 and 5 by now
    expect(readAlphas(points, 4)).toEqual([38, 38, 255, 38])
  })

  it('has a box stand out without writing anything per point', () => {
    const { plot, points } = show({ selectedBox: { x: [0.6, 0.4], z: [0, Infinity] } })
    const main = points.children[0] as PlotMesh3D

    expect(main.selectedLow.toArray()).toEqual([expect.closeTo(0.4), -1e30, 0, 0])
    expect(main.selectedHigh.toArray()).toEqual([expect.closeTo(0.6), 1e30, 1e30, 0])
    expect(readAlphas(points, 3)).toEqual([255, 255, 255])
    points.setOptions({ selectedBox: null })
    plot.prepare()
    expect(main.selectedLow.x).toBe(-1e30)
  })

  it('filters by height, or by a list, and finds nothing where a point is left out', () => {
    const { plot, points } = show({ filterRange: [0.4, 1] })
    const readHit = (index: number) => plot.fromPixels(...plot.toPixels(data.x[index]!, data.y[index]!, data.z[index]!)).hit?.index

    expect(plot.findInside(all)).toEqual([{ mark: points, indices: [1, 2] }])
    expect([readHit(0), readHit(1)]).toEqual([undefined, 1])
    points.setOptions({ values: [5, 6, 7], filterRange: [0, 5] })
    plot.prepare()
    expect(plot.findInside(all)).toEqual([{ mark: points, indices: [0] }])
  })
})

it('fades the samples and bars that are not selected, and shows them again', () => {
  const points = new ScatterMark({ data: [1, 2, 3], fill: '#000000', selected: [1] })
  const bars = new BarMark({ data: [1, 2, 3], fill: '#000000', selected: [2] })
  const plot = createPlot(points, bars)

  expect(readAlphas(points, 3)).toEqual([38, 255, 38])
  expect(readAlphas(bars, 3)).toEqual([38, 38, 255])

  points.setOptions({ selected: null })
  bars.setOptions({ selected: null })
  plot.prepare()
  expect(readAlphas(points, 3)).toEqual([255, 255, 255])
  expect(readAlphas(bars, 3)).toEqual([255, 255, 255])
})

const createGestures = (plot: Plot) => {
  const element = document.createElement('div')
  const controller = new InteractionController({
    element,
    findTarget: () => ({ area: plot.createInteractionArea(0, 0), interactions: plot.interactions }),
  })
  const send = (type: string, offsetX: number, offsetY: number): void => {
    const event = new PointerEvent(type, { button: 0, pointerId: 1, pointerType: 'mouse' })

    Object.defineProperties(event, { offsetX: { value: offsetX }, offsetY: { value: offsetY } })
    element.dispatchEvent(event)
  }

  return { send, dispose: () => controller.dispose() }
}

it('tells a click from a drag, which pans on', () => {
  const points = new ScatterMark({ data: { x: [5], y: [5] }, fill: '#000000' })
  const plot = createPlot(points)
  const onSelect = vi.fn()

  plot.add(...plot.createInteractions(), new ClickSelect({ onSelect }))
  const { send, dispose } = createGestures(plot)

  send('pointerdown', 50, 50)
  send('pointerup', 51, 50)
  expect(onSelect).toHaveBeenLastCalledWith({ mark: points, index: 0 }, expect.anything())

  plot.x.zoomBy(2)
  const { start } = plot.x

  send('pointerdown', 50, 50)
  send('pointermove', 80, 50)
  send('pointerup', 80, 50)
  expect(onSelect).toHaveBeenCalledTimes(1)
  expect(plot.x.start).toBeLessThan(start)
  dispose()
})

it('selects with a lasso and with a box', () => {
  const points = new ScatterMark({ data: { x: [2, 8], y: [2, 8] }, fill: '#000000' })
  const plot = createPlot(points)
  const found: (readonly PickedParts[])[] = []
  const lasso = new LassoSelect({ onSelect: parts => found.push(parts) })
  const box = new DragSelect({ axes: 'x', onSelectParts: parts => found.push(parts) })

  plot.add(lasso)
  const { send, dispose } = createGestures(plot)
  const drag = (...places: [number, number][]): void => {
    send('pointerdown', ...places[0]!)
    for (const place of places) send('pointermove', ...place)

    send('pointerup', ...places.at(-1)!)
  }

  drag([5, 95], [40, 95], [40, 60], [5, 60])
  plot.remove(lasso)
  plot.add(box)
  drag([60, 50], [95, 52])
  expect(found).toEqual([[{ mark: points, indices: [0] }], [{ mark: points, indices: [1] }]])
  dispose()
})
