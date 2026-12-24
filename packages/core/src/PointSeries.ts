import { type FinderSource, PointFinder } from './PointFinder.js'
import type { NumberList } from './SampleSeries.js'
import type { Domain } from './scale.js'
import type { PointShape } from './shapes.js'
import type { BoxTest } from './SpatialIndex.js'

/**
 * The options of a `PointSeries`: arrays that are all there, or a `capacity` to append to.
 *
 * @example
 * ```ts
 * import { PointSeries } from '@plotkit/core'
 * const recorded = new PointSeries({ x: [0, 1], y: [2, 3], z: [5, 8] })
 * const live = new PointSeries({ capacity: 100_000 })
 * ```
 */
export interface PointSeriesOptions {
  /** Read in place, never copied. A `NaN` in any of the three leaves its point out. */
  x?: NumberList
  y?: NumberList
  z?: NumberList
  /** Makes an empty series to append to, which keeps this many points (rounded up to a power of two) and forgets the oldest. */
  capacity?: number
}

const HIGHEST_CAPACITY = 2 ** 28
/** Points of a series made from arrays stay at their place: `index & -1` is `index`. */
const NO_WRAP = -1

const AXES = ['x', 'y', 'z'] as const

const findRange = (values: NumberList, count: number): Domain | null => {
  let lowest = Infinity
  let highest = -Infinity

  for (let i = 0; i < count; i++) {
    const value = values[i]!

    // A NaN compares false
    if (value < lowest) lowest = value

    if (value > highest) highest = value
  }

  return lowest <= highest ? [lowest, highest] : null
}

/**
 * Points in space, for the marks of a 3D plot. They are numbered from `firstIndex` to `endIndex` (not included), and a stream's
 * numbers go on growing as it forgets the oldest.
 *
 * @example
 * ```ts
 * import { PointSeries } from '@plotkit/core'
 * const path = new PointSeries({ capacity: 10_000 })
 * path.append(1, 2, 3)
 * path.appendMany([1, 2], [3, 4], [5, 6])
 * ```
 */
export class PointSeries {
  /** Grows with every change. */
  version = 0
  /** Grows when points already there may have changed, and not when new ones are only appended. */
  rewrites = 0
  firstIndex = 0
  endIndex = 0
  /** How many points a series to append to keeps: a power of two. Null for one made from arrays. */
  readonly capacity: number | null
  /** The coordinates, by slot: see `getSlot`. */
  readonly x: NumberList
  readonly y: NumberList
  readonly z: NumberList
  protected readonly mask: number
  protected readonly knownRanges = { version: -1, x: null as Domain | null, y: null as Domain | null, z: null as Domain | null }
  protected readonly finder = new PointFinder()
  protected readonly listeners = new Set<() => void>()

  constructor({ x, y, z, capacity }: PointSeriesOptions) {
    if (capacity !== undefined) {
      if (x !== undefined || y !== undefined || z !== undefined) {
        throw new Error('PointSeries: give either arrays (x, y, z) or a capacity to append to, not both.')
      }

      if (!(capacity >= 1) || capacity > HIGHEST_CAPACITY) throw new Error(`PointSeries: capacity must be from 1 to ${HIGHEST_CAPACITY}, not ${capacity}.`)

      const size = 2 ** Math.ceil(Math.log2(capacity))

      this.capacity = size
      this.mask = size - 1
      this.x = new Float64Array(size)
      this.y = new Float64Array(size)
      this.z = new Float64Array(size)

      return
    }

    if (x === undefined || y === undefined || z === undefined) throw new Error('PointSeries: give the points as x, y and z, or a capacity to append to.')

    requireSameLength(x, y, z)
    this.capacity = null
    this.mask = NO_WRAP
    this.x = x
    this.y = y
    this.z = z
    this.endIndex = x.length
  }

  get length(): number {
    return this.endIndex - this.firstIndex
  }

  /** Where a point is stored: it stays there until a stream overwrites it with the one `capacity` later. */
  getSlot(index: number): number {
    return index & this.mask
  }

  /** Calls `listener` after every change. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** Adds one point. Only for a series made with a `capacity`. */
  append(x: number, y: number, z: number): void {
    this.appendMany([x], [y], [z])
  }

  /** Adds several points and tells the marks once. Only for a series made with a `capacity`. */
  appendMany(x: NumberList, y: NumberList, z: NumberList): void {
    requireSameLength(x, y, z)
    const capacity = this.requireCapacity()
    const { mask, endIndex } = this
    const [targetX, targetY, targetZ] = [this.x as Float64Array, this.y as Float64Array, this.z as Float64Array]

    // Of more than the series keeps, only the last ones
    for (let i = Math.max(0, x.length - capacity); i < x.length; i++) {
      const slot = (endIndex + i) & mask

      targetX[slot] = x[i]!
      targetY[slot] = y[i]!
      targetZ[slot] = z[i]!
    }

    this.endIndex = endIndex + x.length
    this.firstIndex = Math.max(this.firstIndex, this.endIndex - capacity)
    this.changed()
  }

  /** Forgets every point of a series made with a `capacity`. */
  clear(): void {
    this.requireCapacity()
    this.firstIndex = 0
    this.endIndex = 0
    this.rewrites++
    this.changed()
  }

  /** Says that the arrays given to the constructor were written to in place. */
  touch(): void {
    this.rewrites++
    this.changed()
  }

  /** The lowest and highest value along an axis, or null without points. */
  readRange(axis: 'x' | 'y' | 'z'): Domain | null {
    const { knownRanges, version } = this

    if (knownRanges.version !== version) {
      for (const name of AXES) knownRanges[name] = findRange(this[name], this.length)

      knownRanges.version = version
    }

    return knownRanges[axis]
  }

  /**
   * The numbers of the points inside a shape, ascending: what `selected` of a mark takes. It needs no chart. Many small queries
   * of points that stay are faster after `buildIndex`.
   */
  findInside(shape: PointShape): number[] {
    return this.finder.findInside(this.finderSource, shape)
  }

  /** Sorts the points by place, for queries that no longer look at each: some 0.1 s for a million. A change of the points drops it. */
  buildIndex(): void {
    this.finder.build(this.finderSource)
  }

  /** Makes a little of the index, for a mark to call when it is pointed at. @internal */
  prepareIndex(): void {
    this.finder.prepare(this.finderSource)
  }

  /** The numbers of the points in the boxes that pass, in no order; null without an index, or when most would do. @internal */
  findCandidates(isWanted: BoxTest): Uint32Array | null {
    return this.finder.findCandidates(this.finderSource, isWanted)
  }

  protected get finderSource(): FinderSource {
    const { x, y, z, mask, version, firstIndex, endIndex, length } = this

    return { x, y, z, mask, version, firstIndex, endIndex, count: length }
  }

  protected requireCapacity(): number {
    if (this.capacity === null) {
      throw new Error('PointSeries: this one is made from arrays. To append, make it with a capacity: new PointSeries({ capacity: 10_000 }).')
    }

    return this.capacity
  }

  protected changed(): void {
    this.version++
    for (const listener of this.listeners) listener()
  }
}

const requireSameLength = (x: NumberList, y: NumberList, z: NumberList): void => {
  if (x.length === y.length && x.length === z.length) return

  throw new Error(`PointSeries: give an x, a y and a z per point, not ${x.length}, ${y.length} and ${z.length}.`)
}

/** Points for a 3D mark: a series, `x`, `y` and `z` arrays, or `[x, y, z]` triples. */
export type PointData =
  | PointSeries
  | { readonly x: NumberList; readonly y: NumberList; readonly z: NumberList }
  | readonly (readonly [x: number, y: number, z: number])[]

const converted = new WeakMap<object, PointSeries>()

const convert = (data: Exclude<PointData, PointSeries>): PointSeries =>
  'x' in data
    ? new PointSeries({ x: data.x, y: data.y, z: data.z })
    : new PointSeries({ x: data.map(([x]) => x), y: data.map(([, y]) => y), z: data.map(([, , z]) => z) })

/**
 * The series for any form of points. The same array or object always gives the same series. Arrays are read in place: after
 * writing to one, call `touch()` on its series.
 *
 * @example
 * ```ts
 * import { toPointSeries } from '@plotkit/core'
 * const series = toPointSeries([[0, 0, 1], [1, 0, 2]])
 * console.log(series.length, series.readRange('z')) // 2, [1, 2]
 * ```
 */
export const toPointSeries = (data: PointData): PointSeries => {
  if (data instanceof PointSeries) return data

  let series = converted.get(data)

  if (series === undefined) {
    series = convert(data)
    converted.set(data, series)
  }

  return series
}
