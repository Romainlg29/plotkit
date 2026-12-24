import type { Domain } from './scale.js'

/** What a shape reaches along each axis, in the values of the data. */
export interface ShapeBounds {
  readonly x: Domain
  readonly y: Domain
  readonly z: Domain
}

/**
 * A part of the plane or of space, in the values of the data, for the `findInside` of a series. Implement it for a shape of your own.
 *
 * @example
 * ```ts
 * import { type PointShape, toPointSeries } from '@plotkit/core'
 * const shell: PointShape = {
 *   bounds: { x: [-2, 2], y: [-2, 2], z: [-2, 2] },
 *   contains: (x, y, z) => Math.abs(x * x + y * y + z * z - 2) < 1,
 * }
 * console.log(toPointSeries([[0, 0, 0], [1, 1, 0]]).findInside(shell)) // [1]
 * ```
 */
export interface PointShape {
  /** Points outside are never asked about: the tighter it is, the faster a query. */
  readonly bounds: ShapeBounds
  /** In a flat series z is 0. */
  contains(x: number, y: number, z: number): boolean
}

const EVERYWHERE: Domain = [-Infinity, Infinity]

const sort = ([first, second]: Domain): Domain => [Math.min(first, second), Math.max(first, second)]

/** Rows that the edges of an outline are sorted into: a point looks only at those of its own. */
const MOST_ROWS = 256

const reach = (center: number, radius: number): Domain => [center - radius, center + radius]

/** The options of a `BoxShape`: a range along each axis, in any order, its ends included. Default: all of the axis. */
export interface BoxShapeOptions {
  x?: Domain
  y?: Domain
  z?: Domain
}

/**
 * A range along each axis: a rectangle, a box in space, or a slice when an axis is left out.
 *
 * @example
 * ```ts
 * import { BoxShape, toSampleSeries } from '@plotkit/core'
 * const series = toSampleSeries({ x: [1, 5, 9], y: [2, 4, 6] })
 * console.log(series.findInside(new BoxShape({ x: [4, 10], y: [0, 5] }))) // [1]
 * ```
 */
export class BoxShape implements PointShape {
  readonly bounds: ShapeBounds

  constructor({ x = EVERYWHERE, y = EVERYWHERE, z = EVERYWHERE }: BoxShapeOptions = {}) {
    this.bounds = { x: sort(x), y: sort(y), z: sort(z) }
  }

  /** @hot */
  contains(x: number, y: number, z: number): boolean {
    const { bounds } = this

    return x >= bounds.x[0] && x <= bounds.x[1] && y >= bounds.y[0] && y <= bounds.y[1] && z >= bounds.z[0] && z <= bounds.z[1]
  }
}

/** The options of a `SphereShape`. */
export interface SphereShapeOptions {
  center: readonly [x: number, y: number, z: number]
  /** In the values of the axes: one for each when their units differ. */
  radius: number | readonly [x: number, y: number, z: number]
}

/**
 * What is within a distance of a point of space.
 *
 * @example
 * ```ts
 * import { SphereShape, toPointSeries } from '@plotkit/core'
 * const series = toPointSeries({ x: [0, 1, 5], y: [0, 1, 5], z: [0, 1, 5] })
 * console.log(series.findInside(new SphereShape({ center: [0, 0, 0], radius: 2 }))) // [0, 1]
 * ```
 */
export class SphereShape implements PointShape {
  readonly bounds: ShapeBounds
  protected readonly center: readonly [x: number, y: number, z: number]
  protected readonly radii: readonly [x: number, y: number, z: number]

  constructor({ center, radius }: SphereShapeOptions) {
    this.center = center
    this.radii = typeof radius === 'number' ? [radius, radius, radius] : radius
    this.bounds = { x: reach(center[0], this.radii[0]), y: reach(center[1], this.radii[1]), z: reach(center[2], this.radii[2]) }
  }

  /** @hot */
  contains(x: number, y: number, z: number): boolean {
    const { center, radii } = this
    const across = (x - center[0]) / radii[0]
    const away = (y - center[1]) / radii[1]
    const up = (z - center[2]) / radii[2]

    return across * across + away * away + up * up <= 1
  }
}

/** The options of a `CircleShape`. */
export interface CircleShapeOptions {
  center: readonly [x: number, y: number]
  /** In the values of the axes: one for each when their units differ. */
  radius: number | readonly [x: number, y: number]
  /** The heights it reaches in space, where it is a cylinder. Default: all. */
  z?: Domain
}

/**
 * What is within a distance of a point of the plane; in space, an upright cylinder.
 *
 * @example
 * ```ts
 * import { CircleShape, toSampleSeries } from '@plotkit/core'
 * const series = toSampleSeries({ x: [0, 3, 9], y: [0, 4, 9] })
 * console.log(series.findInside(new CircleShape({ center: [0, 0], radius: 5 }))) // [0, 1]
 * ```
 */
export class CircleShape implements PointShape {
  readonly bounds: ShapeBounds
  protected readonly center: readonly [x: number, y: number]
  protected readonly radii: readonly [x: number, y: number]

  constructor({ center, radius, z = EVERYWHERE }: CircleShapeOptions) {
    this.center = center
    this.radii = typeof radius === 'number' ? [radius, radius] : radius
    this.bounds = { x: reach(center[0], this.radii[0]), y: reach(center[1], this.radii[1]), z: sort(z) }
  }

  /** @hot */
  contains(x: number, y: number, z: number): boolean {
    const { center, radii, bounds } = this
    const across = (x - center[0]) / radii[0]
    const away = (y - center[1]) / radii[1]

    return across * across + away * away <= 1 && z >= bounds.z[0] && z <= bounds.z[1]
  }
}

/** The options of a `PolygonShape`. */
export interface PolygonShapeOptions {
  /** The outline, in order. The last corner joins the first, and what a crossing outline goes around twice is outside. */
  corners: readonly (readonly [x: number, y: number])[]
  /** The heights it reaches in space, where it is a prism. Default: all. */
  z?: Domain
}

/**
 * What is inside an outline; in space, an upright prism.
 *
 * @example
 * ```ts
 * import { PolygonShape, toSampleSeries } from '@plotkit/core'
 * const series = toSampleSeries({ x: [1, 9], y: [2, 2] })
 * console.log(series.findInside(new PolygonShape({ corners: [[0, 0], [10, 0], [0, 10]] }))) // [0]
 * ```
 */
export class PolygonShape implements PointShape {
  readonly bounds: ShapeBounds
  /** x and y of both ends of each edge, for each row of the outline the edges that pass through it. */
  protected readonly edges: Float64Array
  /** Where the edges of each row start, and at last where those of the last one end. */
  protected readonly rowStarts: Uint32Array
  protected readonly rowsPerUnit: number

  constructor({ corners, z = EVERYWHERE }: PolygonShapeOptions) {
    const [low, high] = findReach(corners, 1)
    const rows = Math.min(MOST_ROWS, Math.max(1, corners.length))
    const edgesByRow = Array.from({ length: rows }, (): number[] => [])

    this.bounds = { x: findReach(corners, 0), y: [low, high], z: sort(z) }
    this.rowsPerUnit = high > low ? rows / (high - low) : 0

    for (const [i, to] of corners.entries()) {
      const from = corners.at(i - 1)!
      const last = this.findRow(Math.max(from[1], to[1]), rows)

      for (let row = this.findRow(Math.min(from[1], to[1]), rows); row <= last; row++) edgesByRow[row]!.push(...from, ...to)
    }

    this.rowStarts = new Uint32Array(rows + 1)
    for (const [row, edges] of edgesByRow.entries()) this.rowStarts[row + 1] = this.rowStarts[row]! + edges.length

    this.edges = Float64Array.from(edgesByRow.flat())
  }

  /** Counts the edges to the right of the point: an odd number is inside. @hot */
  contains(x: number, y: number, z: number): boolean {
    const { bounds, edges, rowStarts } = this

    if (!(z >= bounds.z[0] && z <= bounds.z[1] && y >= bounds.y[0] && y <= bounds.y[1])) return false

    const row = this.findRow(y, rowStarts.length - 1)
    const end = rowStarts[row + 1]!
    let isInside = false

    for (let i = rowStarts[row]!; i < end; i += 4) {
      const fromY = edges[i + 1]!
      const toY = edges[i + 3]!

      if (toY > y === fromY > y) continue

      if (x < edges[i + 2]! + ((y - toY) / (fromY - toY)) * (edges[i]! - edges[i + 2]!)) isInside = !isInside
    }

    return isInside
  }

  /** @hot */
  protected findRow(y: number, rows: number): number {
    return Math.min(rows - 1, Math.floor((y - this.bounds.y[0]) * this.rowsPerUnit))
  }
}

const findReach = (corners: PolygonShapeOptions['corners'], axis: 0 | 1): Domain => {
  let [lowest, highest] = [Infinity, -Infinity]

  for (const corner of corners) {
    lowest = Math.min(lowest, corner[axis])
    highest = Math.max(highest, corner[axis])
  }

  return [lowest, highest]
}
