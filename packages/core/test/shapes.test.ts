import { expect, it } from 'vitest'

import { BoxShape, CircleShape, PointSeries, type PointShape, PolygonShape, SampleSeries, SphereShape } from '../src/index.js'

/** The same numbers on every run. */
const createRandom = (seed: number): (() => number) => {
  let state = seed

  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648

    return state / 2_147_483_648
  }
}

const createList = (count: number, seed: number): Float64Array => Float64Array.from({ length: count }, createRandom(seed))

const createCloud = (count: number) => ({ x: createList(count, 1), y: createList(count, 2), z: createList(count, 3) })

it('finds points in boxes, slices, spheres, cylinders and prisms, their edges included', () => {
  const series = new PointSeries({ x: [0, 1, 2, 3], y: [0, 1, 2, 3], z: [0, 1, 2, Number.NaN] })

  expect(series.findInside(new BoxShape({ x: [2, 1], y: [0, 5] }))).toEqual([1, 2])
  expect(series.findInside(new BoxShape({ z: [0, 1] }))).toEqual([0, 1])
  expect(series.findInside(new BoxShape())).toEqual([0, 1, 2])
  expect(series.findInside(new SphereShape({ center: [0, 0, 0], radius: 2 }))).toEqual([0, 1])
  expect(series.findInside(new SphereShape({ center: [0, 0, 0], radius: [10, 10, 1] }))).toEqual([0])
  expect(series.findInside(new CircleShape({ center: [1, 1], radius: 1.5, z: [1, 9] }))).toEqual([1, 2])
  expect(
    series.findInside(
      new PolygonShape({
        corners: [
          [1.5, 0],
          [9, 0],
          [1.5, 9],
        ],
        z: [0, 5],
      }),
    ),
  ).toEqual([2])
})

it('knows what is inside a star of many corners, and that nothing is in an empty or a flat outline', () => {
  const corners = Array.from({ length: 500 }, (_value, i): [number, number] => {
    const [angle, radius] = [(i / 250) * Math.PI, i % 2 === 0 ? 1 : 0.8]

    return [Math.cos(angle) * radius, Math.sin(angle) * radius]
  })
  const star = new PolygonShape({ corners })
  const random = createRandom(4)

  for (let i = 0; i < 2000; i++) {
    const [angle, distance] = [random() * 2 * Math.PI, random() * 1.5]

    if (distance < 0.79 || distance > 1) expect(star.contains(Math.cos(angle) * distance, Math.sin(angle) * distance, 0)).toBe(distance < 0.79)
  }

  expect(new PolygonShape({ corners: [] }).contains(0, 0, 0)).toBe(false)
  expect(
    new PolygonShape({
      corners: [
        [0, 1],
        [5, 1],
      ],
    }).contains(2, 1, 0),
  ).toBe(false)
})

it('finds samples of a flat series, in order or not, evenly spaced or not', () => {
  const box = new BoxShape({ x: [2, 4], y: [0, 5] })

  expect(new SampleSeries({ x: [1, 2, 3, 4, 5], y: [1, 1, 9, 1, 1] }).findInside(box)).toEqual([1, 3])
  expect(new SampleSeries({ x: [5, 4, 3, 2, 1], y: [1, 1, 9, 1, 1] }).findInside(box)).toEqual([1, 3])
  expect(new SampleSeries({ y: [1, 1, 1, 9, 1, 1] }).findInside(box)).toEqual([2, 4])
  // Flat samples lie at a height of 0
  expect(new SampleSeries({ y: [1, 1, 1] }).findInside(new BoxShape({ z: [1, 2] }))).toEqual([])
  expect(new SampleSeries({ x: [2, 1], y: [0, 0] }).findInside(new SphereShape({ center: [1, 0, 0], radius: 0.5 }))).toEqual([1])
})

it('finds the same with an index, for points far apart, equal or missing', () => {
  const { x, y, z } = createCloud(30_000)

  x[7] = 1e9
  y[8] = -1e9
  z[9] = Number.NaN
  z[10] = Infinity
  x.fill(0.5, 100, 400)
  const indexed = new PointSeries({ x, y, z })
  const shapes: PointShape[] = [
    new BoxShape({ x: [0.4, 0.5], y: [0.1, 0.4], z: [0.2, 0.6] }),
    new SphereShape({ center: [0.5, 0.5, 0.5], radius: 0.1 }),
    new BoxShape({ x: [1e8, 1e10] }),
    new BoxShape({ z: [10, Infinity] }),
    new BoxShape(),
  ]

  indexed.buildIndex()
  for (const shape of shapes) {
    const expected = [...x.keys()].filter(i => shape.contains(x[i]!, y[i]!, z[i]!))

    expect(expected.length).toBeGreaterThan(0)
    expect(indexed.findInside(shape)).toEqual(expected)
  }

  const flat = new SampleSeries({ x, y })
  const circle = new CircleShape({ center: [0.3, 0.7], radius: 0.05 })

  flat.buildIndex()
  expect(flat.findInside(circle)).toEqual([...x.keys()].filter(i => circle.contains(x[i]!, y[i]!, 0)))
})

it('numbers the points of a stream as its marks do, and drops the index when it goes on', () => {
  const stream = new PointSeries({ capacity: 1024 })
  const { x, y, z } = createCloud(3000)
  const shape = new BoxShape({ x: [0, 0.2], y: [0, 0.2] })
  const expected = (from: number, to: number): number[] => [...x.keys()].slice(from, to).filter(i => shape.contains(x[i]!, y[i]!, z[i]!))

  stream.appendMany(x.subarray(0, 2500), y.subarray(0, 2500), z.subarray(0, 2500))
  stream.buildIndex()
  expect(stream.findInside(shape)).toEqual(expected(2500 - 1024, 2500))
  stream.appendMany(x.subarray(2500), y.subarray(2500), z.subarray(2500))
  expect(stream.findInside(shape)).toEqual(expected(3000 - 1024, 3000))
})

it('makes an index bit by bit of points that stay, and of none that keep changing', () => {
  const still = new PointSeries(createCloud(60_000))
  const everywhere = (): boolean => false

  still.prepareIndex()
  expect(still.findCandidates(everywhere)).toBeNull()
  for (let i = 0; i < 1000 && still.findCandidates(everywhere) === null; i++) still.prepareIndex()

  expect(still.findCandidates(everywhere)).toHaveLength(0)
  still.touch()
  expect(still.findCandidates(everywhere)).toBeNull()
})

it('makes an index of nothing', () => {
  const empty = new PointSeries({ x: [Number.NaN], y: [1], z: [1] })

  empty.buildIndex()
  expect(empty.findInside(new BoxShape())).toEqual([])
})
