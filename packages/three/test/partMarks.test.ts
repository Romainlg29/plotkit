import { layoutFlows, projectRegions } from '@plotkit/core'
import { describe, expect, it } from 'vitest'

import {
  BarMark,
  FunnelMark,
  GaugeMark,
  LabelMark,
  type Mark,
  NetworkMark,
  PieMark,
  Plot,
  type PlotOptions,
  SankeyMark,
  ScatterMark,
  ShapeMark,
  SunburstMark,
  TreemapMark,
  TreeMark,
  ViolinMark,
  WaterfallMark,
} from '../src/index.js'

const show = (options: PlotOptions, ...marks: Mark[]): Plot => {
  const plot = new Plot({ margin: 0, ...options }).add(...marks)

  plot.setSize(400, 200)
  // An update that lays a mark out asks for one more
  plot.prepare()
  plot.prepare()

  return plot
}

/** The part at a place in values. */
const findAt = (plot: Plot, x: number, y: number): number | null => plot.fromPixels(...plot.toPixels(x, y)).hit?.index ?? null

const TREE = {
  name: 'All',
  children: [
    {
      name: 'A',
      children: [
        { name: 'A1', value: 6 },
        { name: 'A2', value: 6 },
      ],
    },
    { name: 'B', value: 12 },
  ],
}

describe('what is under the pointer', () => {
  it('is the part painted last, and follows the cursor', () => {
    const [below, above] = [
      new ScatterMark({ data: [[5, 5]] }),
      new ScatterMark({
        data: [
          [2, 2],
          [5, 5],
        ],
        layer: 1,
      }),
    ]
    const plot = show({ x: [0, 10], y: [0, 10] }, above, below, new BarMark({ data: [5] }))

    expect(plot.fromPixels(200, 100).hit).toEqual({ mark: above, index: 1 })
    expect(plot.hit).toBeNull()
    plot.pointAt(200, 100, false)
    expect(plot.hit).toEqual({ mark: above, index: 1 })
    above.visible = false
    expect(plot.hit).toEqual({ mark: below, index: 0 })
    plot.pointAt(900, 100, false)
    expect(plot.hit).toBeNull()
  })

  it('is a slice of a pie', () => {
    const plot = show({ projection: 'polar' }, new PieMark({ data: [1, 3] }))

    expect([findAt(plot, 0.1, 0.5), findAt(plot, 0.6, 0.5)]).toEqual([0, 1])
  })

  it('is a node of a tree, the innermost', () => {
    const treemap = new TreemapMark({ data: TREE })
    const plot = show({}, treemap)

    // Half of the plot each: A on the left, under its title
    expect(findAt(plot, 0.75, 0.5)).toBe(4)
    expect([2, 3]).toContain(findAt(plot, 0.2, 0.3))
    expect(findAt(plot, 0.25, 0.97)).toBe(1)
    expect(treemap.nodes[4]?.node.name).toBe('B')
    expect(plot.needsPrepare).toBe(false)

    const rings = show({ projection: 'polar' }, new SunburstMark({ data: TREE }))

    expect(rings.y.domain).toEqual([0, 2])
    expect([findAt(rings, 0.2, 0.5), findAt(rings, 0.3, 1.5), findAt(rings, 0.7, 0.5), findAt(rings, 0.7, 1.5)]).toEqual([1, 3, 4, null])
    const chart = show({}, new TreeMark({ data: TREE }))

    expect([findAt(chart, 1.25, 0), findAt(chart, 1, -2), findAt(chart, 1.5, -2)]).toEqual([0, 3, null])
    expect(show({}, new TreeMark({ data: TREE, direction: 'right' })).x.domain).toEqual([-0.25, 2.25])
  })
})

describe('what is under the pointer in a diagram', () => {
  it('is a node of a flow, then a link', () => {
    const nodes = [{ name: 'a' }, { name: 'b' }, { name: 'c' }]
    const links = [
      { from: 'a', to: 'c', value: 1 },
      { from: 'b', to: 'c', value: 3 },
    ]
    const plot = show({}, new SankeyMark({ nodes, links }))
    const { bands } = layoutFlows(nodes, links)

    expect(findAt(plot, 0.995, 0.5)).toBe(2)
    expect(findAt(plot, 0.03, bands[1]!.start)).toBe(4)
  })

  it('is a stage, a ring, a node of a network or a violin', () => {
    const funnel = show({}, new FunnelMark({ data: [100, 50, 20] }))

    expect([findAt(funnel, 0, 2), findAt(funnel, 0, 0), findAt(funnel, 45, 1)]).toEqual([0, 2, null])
    const gauge = show({ projection: { innerRadius: 0.5 } }, new GaugeMark({ data: [80, 30], text: '80' }))

    expect([findAt(gauge, 50, 1), findAt(gauge, 50, 0)]).toEqual([0, 1])
    const places = { x: [0, 1, 0.5], y: [0, 0, 1] }
    const network = show(
      { x: [-1, 2], y: [-1, 2] },
      new NetworkMark({ nodes: [{ name: 'a' }, { name: 'b' }, { name: 'c' }], links: [{ from: 0, to: 1 }], places }),
    )

    expect(findAt(network, 0.5, 1)).toBe(2)
    const violins = show({}, new ViolinMark({ data: [[1, 2, 2, 3], [], [2, 3, 4]] }))

    expect([findAt(violins, 0, 2), findAt(violins, 2, 3), findAt(violins, 1, 2)]).toEqual([0, 2, null])
  })
})

describe('shapes', () => {
  const square = [
    [0, 0],
    [4, 0],
    [4, 4],
    [0, 4],
    [0, 0],
  ]
  const hole = [
    [1, 1],
    [3, 1],
    [3, 3],
    [1, 3],
    [1, 1],
  ]
  const regions = { features: [{ geometry: { type: 'Polygon', coordinates: [square, hole] } }, { geometry: null }] }

  it('have holes, and fit the axes', () => {
    const plot = show({ aspect: 1 }, new ShapeMark({ shapes: projectRegions(regions, 'plain'), fills: ['#ff0000', '#0000ff'], stroke: '#000000' }))

    expect([plot.x.domain, plot.y.domain]).toEqual([
      [0, 4],
      [0, 4],
    ])
    expect([findAt(plot, 0.5, 2), findAt(plot, 2, 2)]).toEqual([0, null])
  })

  it('are nothing without corners', () => {
    expect(new ShapeMark({ shapes: [] }).readExtent()).toBeNull()
    expect(show({}, new ShapeMark({ shapes: [[]], stroke: '#ff0000' })).children).toHaveLength(1)
  })
})

it('starts the bars of a waterfall where the last one ended, and draws totals from zero', () => {
  const extent = new WaterfallMark({ data: [100, 50, -80, 0], totals: [0, 3], format: String }).readExtent()

  expect(extent?.y).toEqual([0, 150])
  expect(extent?.x?.map(value => Math.round(value * 100))).toEqual([-35, 335])
})

it('gives a part of a circle the room its rest does not take', () => {
  const { polar, bottom } = show({ projection: { startDegrees: -90, sweepDegrees: 180 } }, new GaugeMark({ data: 5 })).layout

  expect(polar?.outerRadius).toBe(200)
  expect(polar?.centerY).toBeCloseTo(bottom)
  expect(polar?.centerX).toBe(200)
})

it('leaves out labels that would cover one before them', () => {
  const labels = [
    { text: 'First', x: 5, y: 5 },
    { text: 'Second', x: 5.1, y: 5 },
    { text: 'Third', x: 5, y: 1 },
  ]
  const readGlyphs = (mark: LabelMark): number => {
    show({ x: [0, 10], y: [0, 10] }, mark)
    const { content } = mark.children[0] as unknown as { content: { texts: readonly unknown[] } }

    return content.texts.length
  }

  expect(readGlyphs(new LabelMark({ labels }))).toBe(3)
  expect(readGlyphs(new LabelMark({ labels, overlap: 'hide' }))).toBe(2)
})
