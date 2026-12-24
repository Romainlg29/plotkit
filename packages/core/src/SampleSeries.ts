import { EnvelopePyramid } from './EnvelopePyramid.js'
import { type FinderSource, PointFinder } from './PointFinder.js'
import type { Domain } from './scale.js'
import type { PointShape } from './shapes.js'
import type { BoxTest } from './SpatialIndex.js'

/** Any list of numbers read by index: an array or a typed array. */
export type NumberList = ArrayLike<number>

/**
 * The options of a `SampleSeries`: arrays that are all there, or a `capacity` to append to.
 *
 * @example
 * ```ts
 * import { SampleSeries } from '@plotkit/core'
 * const recorded = new SampleSeries({ x: new Float64Array([0, 1, 3]), y: new Float32Array([5, 2, 8]) })
 * const evenlySpaced = new SampleSeries({ y: new Float32Array(48_000), step: 1 / 48_000 })
 * const live = new SampleSeries({ capacity: 100_000 })
 * ```
 */
export interface SampleSeriesOptions {
  /** Read in place, never copied. Leave it out for evenly spaced samples (`start`, `step`). */
  x?: NumberList
  /** Read in place, never copied. A `NaN` breaks the line. */
  y?: NumberList
  /** A third number per sample, such as a temperature or a time, for a mark to colour or filter by. Read in place, never copied. */
  values?: NumberList
  /** The x of the first sample when `x` is left out. Default: 0. */
  start?: number
  /** The x between two samples when `x` is left out. Default: 1. */
  step?: number
  /** Makes an empty series to append to, which keeps this many samples (rounded up to a power of two) and forgets the oldest. */
  capacity?: number
}

/** Indices stay below 2 ** 31, where bitwise operators wrap. */
const HIGHEST_INDEX = 2 ** 30
/** A static series' index is its place in the array: `index & -1` is `index`. */
const NO_WRAP = -1

const checkLengths = (y: NumberList, others: { readonly x: NumberList | undefined; readonly values: NumberList | undefined }): void => {
  for (const [name, list] of Object.entries(others)) {
    if (list !== undefined && list.length !== y.length) {
      throw new Error(`SampleSeries: ${name} has ${list.length} values and y has ${y.length}: give one of each per sample.`)
    }
  }
}

const isAscending = (values: NumberList): boolean => {
  for (let i = 1; i < values.length; i++) {
    if (!(values[i]! >= values[i - 1]!)) return false
  }

  return true
}

/**
 * The samples of a line, an area or a scatter. Marks given the same series share it, with its levels of detail, so ten
 * million samples cost a chart what a few thousand do. Its samples are numbered from `firstIndex` to `endIndex` (not
 * included), and a stream's numbers go on growing as it forgets the oldest.
 *
 * @example
 * ```ts
 * import { SampleSeries } from '@plotkit/core'
 * const temperature = new SampleSeries({ capacity: 10_000 })
 * temperature.append(Date.now(), 21.4)
 * temperature.appendMany([1, 2, 3], [4, 5, 6])
 * ```
 */
export class SampleSeries {
  /** Grows with every change of the samples. */
  version = 0
  /** Grows when samples already there may have changed, and not when new ones are only appended. */
  rewrites = 0
  firstIndex = 0
  endIndex = 0
  /** Whether x never goes back: only then can a line leave samples out and find one by its x. */
  sorted = true
  /** How many samples a series to append to keeps: a power of two. Null for a series made from arrays. */
  readonly capacity: number | null
  protected x: NumberList | null
  protected y: NumberList
  /** Null until a sample comes with one. */
  protected values: NumberList | null = null
  protected start: number
  protected readonly step: number
  protected readonly mask: number
  protected pyramid: EnvelopePyramid | null = null
  protected isPyramidStale = false
  /** The extremes of the values: a stream's range is asked for at every change. */
  protected valuePyramid: EnvelopePyramid | null = null
  /** The ranges last read, and of which version: an automatic axis asks at every change. */
  protected readonly knownRanges = {
    xVersion: -1,
    x: null as Domain | null,
    yVersion: -1,
    y: null as Domain | null,
    valueVersion: -1,
    value: null as Domain | null,
  }

  protected readonly finder = new PointFinder()
  protected readonly listeners = new Set<() => void>()

  constructor({ x, y, values, start = 0, step = 1, capacity }: SampleSeriesOptions) {
    this.start = start
    this.step = step
    if (!(step > 0)) throw new Error(`SampleSeries: step must be above 0, not ${step}.`)

    if (capacity !== undefined) {
      const hasArrays = x !== undefined || y !== undefined || values !== undefined

      if (hasArrays) throw new Error('SampleSeries: give either arrays (x, y, values) or a capacity to append to, not both.')

      if (!(capacity >= 1) || capacity > HIGHEST_INDEX / 4) throw new Error(`SampleSeries: capacity must be from 1 to ${HIGHEST_INDEX / 4}, not ${capacity}.`)

      const size = 2 ** Math.ceil(Math.log2(capacity))

      this.capacity = size
      this.mask = size - 1
      this.x = new Float64Array(size)
      this.y = new Float64Array(size)

      return
    }

    if (y === undefined) throw new Error('SampleSeries: give the samples as y (and x), or a capacity to append to.')

    checkLengths(y, { x, values })
    this.capacity = null
    this.values = values ?? null
    this.mask = NO_WRAP
    this.x = x ?? null
    this.y = y
    this.endIndex = y.length
    this.sorted = x === undefined || isAscending(x)
  }

  get length(): number {
    return this.endIndex - this.firstIndex
  }

  getX(index: number): number {
    return this.x === null ? this.start + this.step * index : this.x[index & this.mask]!
  }

  getY(index: number): number {
    return this.y[index & this.mask]!
  }

  /** Whether samples have a third number. */
  get hasValues(): boolean {
    return this.values !== null
  }

  /** The third number of a sample; NaN when it has none. */
  getValue(index: number): number {
    return this.values === null ? Number.NaN : this.values[index & this.mask]!
  }

  /** Where a sample is stored: it stays there until a stream overwrites it with the one `capacity` later. */
  getSlot(index: number): number {
    return index & this.mask
  }

  /** Calls `listener` after every change of the samples. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** Adds one sample, and a third number to colour or filter it by. Only for a series made with a `capacity`. */
  append(x: number, y: number, value = Number.NaN): void {
    if (!Number.isNaN(value)) this.makeValues()

    this.write(x, y, value)
    this.commit(1)
  }

  /** Adds several samples and tells the marks once. Only for a series made with a `capacity`. */
  appendMany(x: NumberList, y: NumberList, values?: NumberList): void {
    checkLengths(y, { x, values })
    if (values !== undefined) this.makeValues()

    // Of more than the series keeps, only the last ones, numbered as if the others had been there
    const from = Math.max(0, y.length - this.requireCapacity())

    if (from > 0) {
      this.endIndex += from
      this.firstIndex = this.endIndex
    }

    for (let i = from; i < y.length; i++) this.write(x[i]!, y[i]!, values === undefined ? Number.NaN : values[i]!)

    this.commit(y.length - from)
  }

  /** Forgets every sample of a series made with a `capacity`. */
  clear(): void {
    this.requireCapacity()
    this.firstIndex = 0
    this.endIndex = 0
    this.sorted = true
    this.pyramid = null
    this.valuePyramid = null
    this.rewrites++
    this.changed()
  }

  /** Says that the arrays given to the constructor were written to in place. */
  touch(): void {
    this.sorted = this.x === null || this.capacity !== null || isAscending(this.x)
    this.isPyramidStale = true
    this.valuePyramid = null
    this.rewrites++
    this.changed()
  }

  /** The number of the first sample at or after `x` (`endIndex` when there is none). Needs a sorted series. */
  findIndexAt(x: number): number {
    if (this.x === null) return Math.min(this.endIndex, Math.max(this.firstIndex, Math.ceil((x - this.start) / this.step)))

    let low = this.firstIndex
    let high = this.endIndex

    while (low < high) {
      const middle = (low + high) >>> 1

      if (this.x[middle & this.mask]! < x) low = middle + 1
      else high = middle
    }

    return low
  }

  /** The number of the sample closest to `x`, or null when there is none. Needs a sorted series. */
  findNearest(x: number): number | null {
    if (this.length === 0 || !this.sorted) return null

    const after = Math.min(this.endIndex - 1, this.findIndexAt(x))
    const before = Math.max(this.firstIndex, after - 1)

    return Math.abs(this.getX(before) - x) <= Math.abs(this.getX(after) - x) ? before : after
  }

  /**
   * The numbers of the samples inside a shape, ascending: what `selected` of a mark takes. It needs no chart. Many small queries
   * of unsorted samples that stay are faster after `buildIndex`.
   */
  findInside(shape: PointShape): number[] {
    if (!this.sorted) return this.finder.findInside(this.finderSource, shape)

    const { x, z } = shape.bounds
    const found: number[] = []

    if (z[0] > 0 || z[1] < 0) return found

    for (let index = this.findIndexAt(x[0]); index < this.endIndex && this.getX(index) <= x[1]; index++) {
      if (shape.contains(this.getX(index), this.getY(index), 0)) found.push(index)
    }

    return found
  }

  /** Sorts unsorted samples by place, for queries that no longer look at each: some 0.1 s for a million. A change of the samples drops it. */
  buildIndex(): void {
    if (!this.sorted) this.finder.build(this.finderSource)
  }

  /** Makes a little of the index, for a mark to call when it is pointed at. @internal */
  prepareIndex(): void {
    if (!this.sorted) this.finder.prepare(this.finderSource)
  }

  /** The numbers of the samples in the boxes that pass, in no order; null without an index, or when most would do. @internal */
  findCandidates(isWanted: BoxTest): Uint32Array | null {
    return this.sorted ? null : this.finder.findCandidates(this.finderSource, isWanted)
  }

  /** The extremes over buckets of samples, made on first use. Null for unsorted samples, which cannot be reduced. */
  readPyramid(): EnvelopePyramid | null {
    if (!this.sorted) return null

    if (this.pyramid === null || this.isPyramidStale) {
      this.pyramid ??= new EnvelopePyramid(this.capacity ?? this.length)
      this.isPyramidStale = false
      this.insertSamples(this.pyramid, this.firstIndex)
    }

    return this.pyramid
  }

  /** The lowest and highest x, or null without samples. */
  readXRange(): Domain | null {
    const { knownRanges, version } = this

    if (knownRanges.xVersion !== version) {
      knownRanges.x = this.findXRange()
      knownRanges.xVersion = version
    }

    return knownRanges.x
  }

  /** The lowest and highest y, or null without samples. */
  readYRange(): Domain | null {
    const { knownRanges, version } = this

    if (knownRanges.yVersion !== version) {
      knownRanges.y = this.findYRange()
      knownRanges.yVersion = version
    }

    return knownRanges.y
  }

  /** The lowest and highest third number, or null when no sample has one. */
  readValueRange(): Domain | null {
    const { knownRanges, version, values } = this

    if (values === null) return null

    if (knownRanges.valueVersion !== version) {
      if (this.valuePyramid === null) {
        this.valuePyramid = new EnvelopePyramid(this.capacity ?? this.length)
        this.valuePyramid.insert({ values, mask: this.mask, from: this.firstIndex, to: this.endIndex })
      }

      knownRanges.value = this.findRange(this.valuePyramid, values)
      knownRanges.valueVersion = version
    }

    return knownRanges.value
  }

  /** Only of unsorted samples, which have an x each. */
  protected get finderSource(): FinderSource {
    const { x, y, mask, version, firstIndex, endIndex, length } = this

    return { x: x!, y, z: null, mask, version, firstIndex, endIndex, count: length }
  }

  protected findXRange(): Domain | null {
    if (this.length === 0) return null

    if (this.sorted) return [this.getX(this.firstIndex), this.getX(this.endIndex - 1)]

    return this.scanRange(index => this.getX(index), this.firstIndex, this.endIndex)
  }

  protected findYRange(): Domain | null {
    return this.findRange(this.readPyramid(), this.y)
  }

  /** The lowest and highest of `source`, from the widest buckets of its pyramid. */
  protected findRange(pyramid: EnvelopePyramid | null, source: NumberList): Domain | null {
    const { mask } = this
    const level = pyramid?.levels.at(-1)

    if (level === undefined) return this.scanRange(index => source[index & mask]!, this.firstIndex, this.endIndex)

    let lowest = Infinity
    let highest = -Infinity
    const include = (value: number): void => {
      if (value < lowest) lowest = value

      if (value > highest) highest = value
    }

    for (let bucket = this.firstIndex >> level.shift; bucket <= (this.endIndex - 1) >> level.shift; bucket++) {
      const low = level.lowest[bucket & level.mask]!
      const high = level.highest[bucket & level.mask]!

      if (low >= this.firstIndex && high >= this.firstIndex && low >> level.shift === bucket) {
        include(source[low & mask]!)
        include(source[high & mask]!)
      } else {
        // The oldest bucket of a stream, whose extreme is already forgotten or overwritten
        const from = Math.max(this.firstIndex, bucket << level.shift)

        for (let index = from; index < Math.min(this.endIndex, (bucket + 1) << level.shift); index++) include(source[index & mask]!)
      }
    }

    return lowest <= highest ? [lowest, highest] : null
  }

  protected scanRange(read: (index: number) => number, from: number, to: number): Domain | null {
    let lowest = Infinity
    let highest = -Infinity

    for (let index = from; index < to; index++) {
      const value = read(index)

      if (value < lowest) lowest = value

      if (value > highest) highest = value
    }

    return lowest <= highest ? [lowest, highest] : null
  }

  protected requireCapacity(): number {
    if (this.capacity === null) throw new Error('SampleSeries: only a series made with a capacity can grow. Make one with new SampleSeries({ capacity }).')

    return this.capacity
  }

  /** Samples there before the first value have none. */
  protected makeValues(): void {
    this.values ??= new Float64Array(this.requireCapacity()).fill(Number.NaN)
  }

  protected write(x: number, y: number, value: number): void {
    const capacity = this.requireCapacity()

    if (this.endIndex >= HIGHEST_INDEX) this.lowerIndices(capacity)

    const index = this.endIndex

    if (this.length > 0 && !(x >= this.getX(index - 1))) {
      this.sorted = false
    }

    // A stream's arrays are its own: the constructor made them
    const xs = this.x as Float64Array
    const ys = this.y as Float64Array

    xs[index & this.mask] = x
    ys[index & this.mask] = y
    if (this.values !== null) (this.values as Float64Array)[index & this.mask] = value

    this.endIndex = index + 1
    if (this.length > capacity) this.firstIndex = this.endIndex - capacity
  }

  /** Adds the last `count` samples written to the pyramid, and tells the marks. */
  protected commit(count: number): void {
    if (!this.sorted) this.pyramid = null
    else if (this.pyramid !== null && !this.isPyramidStale) this.insertSamples(this.pyramid, this.endIndex - count)

    if (this.valuePyramid !== null && this.values !== null) {
      this.valuePyramid.insert({ values: this.values, mask: this.mask, from: this.endIndex - count, to: this.endIndex })
    }

    this.changed()
  }

  protected insertSamples(pyramid: EnvelopePyramid, from: number): void {
    pyramid.insert({ values: this.y, mask: this.mask, from, to: this.endIndex })
  }

  protected lowerIndices(capacity: number): void {
    // Every level's bucket count divides the capacity, so the samples keep their places
    const offset = Math.floor(this.firstIndex / capacity) * capacity

    this.firstIndex -= offset
    this.endIndex -= offset
    this.pyramid?.shiftIndices(offset)
    this.valuePyramid?.shiftIndices(offset)
    this.rewrites++
  }

  protected changed(): void {
    this.version++
    for (const listener of this.listeners) listener()
  }
}
