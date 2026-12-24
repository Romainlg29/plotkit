import { describe, expect, it } from 'vitest'

import { createVolumeData, type SurfaceTriangles, traceIsosurface, VolumeData } from '../src/index.js'

const SIZE = 24
const MIDDLE = (SIZE - 1) / 2
const RANGE = [0, SIZE - 1] as const
const createBall = (radius: number, center = MIDDLE): VolumeData =>
  createVolumeData((x, y, z) => radius - Math.hypot(x - center, y - center, z - center), {
    columns: SIZE,
    rows: SIZE,
    layers: SIZE,
    xRange: RANGE,
    yRange: RANGE,
    zRange: RANGE,
  })

const readVector = (list: Float32Array, index: number): [number, number, number] => [list[index * 3]!, list[index * 3 + 1]!, list[index * 3 + 2]!]

/** How many triangles go each way along each side: both ways once for a closed surface. */
const countSides = ({ triangles }: SurfaceTriangles): Map<string, number> => {
  const sides = new Map<string, number>()

  for (let i = 0; i < triangles.length; i += 3) {
    for (const [from, to] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ] as const) {
      const side = `${triangles[i + from]} ${triangles[i + to]}`

      sides.set(side, (sides.get(side) ?? 0) + 1)
    }
  }

  return sides
}

const isClosed = (surface: SurfaceTriangles): boolean => {
  const sides = countSides(surface)

  return [...sides].every(([side, count]) => count === 1 && sides.get(side.split(' ').toReversed().join(' ')) === 1)
}

describe('VolumeData', () => {
  const volume = new VolumeData({ columns: 2, rows: 3, layers: 2, values: Array.from({ length: 12 }, (_value, i) => i) })

  it('reads a value at a place and between places', () => {
    expect(volume.getValue(1, 2, 1)).toBe(11)
    expect(volume.getValue(0.5, 1.5, 0.5)).toBe(6.5)
    expect(volume.getValue(1, 2.1, 1)).toBeNaN()
    expect(volume.readRange()).toEqual([0, 11])
  })

  it('cuts slices across each axis', () => {
    expect([...volume.slice('z', 1).values]).toEqual([6, 7, 8, 9, 10, 11])
    expect([...volume.slice('y', 2).values]).toEqual([4, 5, 10, 11])
    expect([...volume.slice('x', 1).values]).toEqual([1, 3, 5, 7, 9, 11])
  })

  it('says when it changed, and refuses another number of values', () => {
    const other = new VolumeData({ columns: 2, rows: 2, layers: 2 })
    let changes = 0

    other.subscribe(() => changes++)
    expect(other.readRange()).toBeNull()
    other.setValues([1, 2, 3, 4, 5, 6, 7, 8])
    expect(changes).toBe(1)
    expect(other.readRange()).toEqual([1, 8])
    expect(() => other.setValues([1])).toThrow(/need 8 values, not 1/)
    expect(() => new VolumeData({ columns: 1, rows: 2, layers: 2 })).toThrow(/above 1/)
  })
})

describe('traceIsosurface', () => {
  it('goes through a ball at its radius, closed, facing out', () => {
    const surface = traceIsosurface(createBall(8), 0)
    const { positions, normals, triangles } = surface

    expect(isClosed(surface)).toBe(true)
    for (let i = 0; i < positions.length / 3; i++) {
      const outwards = readVector(positions, i).map(value => value - MIDDLE)
      const normal = readVector(normals, i)
      const facing = normal.reduce((sum, value, axis) => sum + value * outwards[axis]!, 0)

      expect(Math.hypot(...outwards)).toBeCloseTo(8, 1)
      expect(facing / Math.hypot(...normal) / Math.hypot(...outwards)).toBeGreaterThan(0.98)
    }

    const first = readVector(positions, triangles[0]!)
    const along = readVector(positions, triangles[1]!).map((value, axis) => value - first[axis]!)
    const away = readVector(positions, triangles[2]!).map((value, axis) => value - first[axis]!)
    const across = [along[1]! * away[2]! - along[2]! * away[1]!, along[2]! * away[0]! - along[0]! * away[2]!, along[0]! * away[1]! - along[1]! * away[0]!]

    // Its corners turn left, seen from outside
    expect(across.reduce((sum, value, axis) => sum + value * (first[axis]! - MIDDLE), 0)).toBeGreaterThan(0)
  })

  it('leaves no hole in any case of a cell, those with two readings too', () => {
    let state = 7
    const random = (): number => {
      state = (state * 48_271) % 2_147_483_647

      return state / 2_147_483_647
    }
    const size = 14
    const isEdge = (i: number): boolean => i === 0 || i === size - 1
    // Below the level all around, so that every surface is closed
    const values = Float32Array.from({ length: size ** 3 }, (_value, i) =>
      isEdge(i % size) || isEdge(Math.floor(i / size) % size) || isEdge(Math.floor(i / size ** 2)) ? 0 : random(),
    )
    const surface = traceIsosurface(new VolumeData({ columns: size, rows: size, layers: size, values }), 0.5)

    expect(surface.triangles.length).toBeGreaterThan(10_000)
    expect(isClosed(surface)).toBe(true)
  })

  it('stops at the walls, and beside a hole', () => {
    const volume = createBall(8, 0)
    const cut = traceIsosurface(volume, 0)

    expect(isClosed(cut)).toBe(false)
    expect(Math.min(...cut.positions)).toBe(0)
    volume.values[8] = Number.NaN
    expect(traceIsosurface(volume, 0).triangles.length).toBeLessThan(cut.triangles.length)
    expect(traceIsosurface(volume, 1000).triangles).toHaveLength(0)
  })
})
