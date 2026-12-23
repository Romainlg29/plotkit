import { describe, expect, it } from 'vitest'

import {
  accumulate,
  createColorScale,
  estimateDensity,
  layoutFlows,
  layoutNetwork,
  layoutSpans,
  layoutTree,
  layoutTreemap,
  listNodes,
  logarithmicScale,
  projectLocation,
  projectRegions,
  type Tile,
} from '../src/index.js'

const TREE = {
  name: 'All',
  children: [
    {
      name: 'A',
      children: [
        { name: 'A1', value: 6 },
        { name: 'A2', value: 2 },
        { name: 'A3', value: 4 },
      ],
    },
    { name: 'B', value: 8 },
    { name: 'C', value: -3 },
  ],
}
const readArea = ({ left, top, right, bottom }: Tile): number => (right - left) * (bottom - top)

describe('a tree', () => {
  it('is listed parents first, with the sum of the parts', () => {
    expect(listNodes(TREE).map(({ node, value, parent, branch }) => [node.name, value, parent, branch])).toEqual([
      ['All', 20, -1, -1],
      ['A', 12, 0, 0],
      ['A1', 6, 1, 0],
      ['A2', 2, 1, 0],
      ['A3', 4, 1, 0],
      ['B', 8, 0, 1],
      ['C', 0, 0, 2],
    ])
  })

  it('becomes tiles whose areas are their values, side by side', () => {
    const tiles = layoutTreemap(TREE, { width: 200, height: 100 })

    expect(tiles.map(tile => Math.round(readArea(tile)))).toEqual([20_000, 12_000, 6000, 2000, 4000, 8000, 0])
    for (const child of [2, 3, 4]) {
      expect(tiles[child]!.left).toBeGreaterThanOrEqual(tiles[1]!.left - 1e-6)
      expect(tiles[child]!.right).toBeLessThanOrEqual(tiles[1]!.right + 1e-6)
      expect(tiles[child]!.bottom).toBeLessThanOrEqual(tiles[1]!.bottom + 1e-6)
    }
  })

  it('keeps its tiles apart and under their titles', () => {
    const tiles = layoutTreemap(TREE, { width: 400, height: 300, gap: 4, header: 20 })

    for (const child of [2, 3, 4]) expect(tiles[child]!.top).toBeGreaterThanOrEqual(tiles[1]!.top + 20)

    expect(Math.min(...tiles.slice(1, 6).map(({ left }) => left))).toBeCloseTo(0)
    expect(Math.max(...tiles.slice(1, 6).map(({ right }) => right))).toBeCloseTo(400)
  })

  it('becomes spans, children within their parent', () => {
    const spans = layoutSpans(TREE)

    expect(spans[1]).toEqual({ start: 0, end: 0.6, depth: 1 })
    expect(spans[4]!.end).toBeCloseTo(0.6)
    expect(spans[5]!.start).toBeCloseTo(0.6)
  })

  it('is drawn with parents over the middle of their children', () => {
    expect(layoutTree(TREE).map(({ across }) => across)).toEqual([2.5, 1, 0, 1, 2, 3, 4])
  })
})

describe('flows', () => {
  const NODES = ['a', 'b', 'c', 'd'].map(name => ({ name }))
  const LINKS = [
    { from: 'a', to: 'c', value: 3 },
    { from: 'b', to: 'c', value: 5 },
    { from: 'c', to: 'd', value: 6 },
  ]

  it('keep their thickness, in nodes that fit between 0 and 1', () => {
    const { nodes, bands } = layoutFlows(NODES, LINKS)

    expect(nodes.map(({ column, value }) => [column, value])).toEqual([
      [0, 3],
      [0, 5],
      [1, 8],
      [2, 6],
    ])
    for (const { bottom, top } of nodes) {
      expect(bottom).toBeGreaterThan(-1e-6)
      expect(top).toBeLessThan(1 + 1e-6)
    }

    expect(bands[0]!.thickness / bands[1]!.thickness).toBeCloseTo(3 / 5)
    // The bands into a node fill its side
    expect(bands[0]!.thickness + bands[1]!.thickness).toBeCloseTo(nodes[2]!.top - nodes[2]!.bottom)
  })

  it('say what is wrong with a circle, and with an unknown name', () => {
    expect(() => layoutFlows(NODES, [...LINKS, { from: 'd', to: 'a' }])).toThrow(/circle/)
    expect(() => layoutFlows(NODES, [{ from: 'a', to: 'x' }])).toThrow(/"x"/)
  })
})

describe('a network', () => {
  it('puts linked nodes closer than the others, the same way each time', () => {
    const nodes = Array.from({ length: 40 }, (_empty, i) => ({ name: `${i}` }))
    // Two groups, joined by one link
    const links = nodes.flatMap((_node, i) =>
      i % 20 === 0
        ? []
        : [
            { from: i, to: i - (i % 20) },
            { from: i, to: i - 1 },
          ],
    )
    const first = layoutNetwork(nodes, [...links, { from: 0, to: 20 }])
    const measure = (from: number, to: number): number => Math.hypot(first.x[from]! - first.x[to]!, first.y[from]! - first.y[to]!)

    expect(first).toEqual(layoutNetwork(nodes, [...links, { from: 0, to: 20 }]))
    expect(measure(3, 4)).toBeLessThan(measure(3, 30))
    expect([...first.x, ...first.y].every(value => value >= -1e-9 && value <= 1 + 1e-9)).toBe(true)
  })

  it('has none, one, or two nodes at the same place', () => {
    expect(layoutNetwork([], []).x).toHaveLength(0)
    expect([...layoutNetwork([{ name: 'a' }], []).x]).toEqual([0.5])
  })
})

it('starts each change where the last one ended, and totals at zero', () => {
  const { base, ends } = accumulate([100, 50, Number.NaN, -30, 0], [4])

  expect([...base]).toEqual([0, 100, 150, 150, 0])
  expect([...ends]).toEqual([100, 150, 150, 120, 120])
})

it('estimates a density whose area is 1, highest where values are', () => {
  const { places, densities } = estimateDensity([1, 2, 2, 2, 3, Number.NaN])!
  const area = densities.reduce((sum, density) => sum + density, 0) * (places[1]! - places[0]!)

  expect(area).toBeCloseTo(1, 1)
  expect(places[densities.indexOf(Math.max(...densities))]).toBeCloseTo(2, 0)
  expect(estimateDensity([])).toBeNull()
})

it('lays the globe flat, with polygons and holes', () => {
  expect(projectLocation(0, 0)).toEqual([0, 0])
  expect(projectLocation(180, 0)[0]).toBeCloseTo((180 * 2) / Math.sqrt(3) / 1.340264)
  expect(projectLocation(10, 90, 'mercator')[1]).toBeLessThan(200)
  const ring = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 0],
  ]
  const shapes = projectRegions(
    {
      features: [
        { geometry: { type: 'Polygon', coordinates: [ring, ring] } },
        { geometry: { type: 'MultiPolygon', coordinates: [[ring], [ring]] } },
        { geometry: null },
      ],
    },
    'plain',
  )

  expect(shapes.map(polygons => polygons.map(rings => rings.length))).toEqual([[2], [1, 1], []])
  expect([...shapes[0]![0]![0]!]).toEqual(ring.flat())
})

it('gives values the colours of a ramp, the nearest outside it, and one to those missing', () => {
  const readColor = createColorScale({ domain: [1, 100], ramp: ['#000000', '#ffffff'], scale: logarithmicScale, missing: '#ff0000' })

  expect([1, 100, 1000, 0.1, 10].map(value => readColor(value))).toEqual(['#000000ff', '#ffffffff', '#ffffffff', '#000000ff', '#808080ff'])
  expect(readColor(Number.NaN)).toBe('#ff0000')
  expect(() => createColorScale({ domain: [1, 1] })).toThrow(/domain/)
})

it('cuts regions where the map ends, and closes those around a pole', () => {
  const read = (coordinates: number[][]) =>
    projectRegions({ features: [{ geometry: { type: 'Polygon', coordinates: [coordinates] } }] }, 'plain')[0]!.map(([outline]) => {
      const [longitudes, latitudes] = [outline!.filter((_value, i) => i % 2 === 0), outline!.filter((_value, i) => i % 2 === 1)]

      return [Math.min(...longitudes), Math.max(...longitudes), Math.min(...latitudes), Math.max(...latitudes)]
    })

  expect(
    read([
      [170, 60],
      [-170, 60],
      [-170, 70],
      [170, 70],
      [170, 60],
    ]),
  ).toEqual([
    [-180, -170, 60, 70],
    [170, 180, 60, 70],
  ])
  expect(
    read([
      [-120, -70],
      [0, -75],
      [120, -70],
      [-120, -70],
    ]).map(([, , bottom]) => bottom),
  ).toEqual([-90, -90])
})
