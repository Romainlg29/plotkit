import { EnvelopePyramid } from './EnvelopePyramid.js'
import type { Domain } from './scale.js'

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
  protected start: number
  protected readonly step: number
  protected readonly mask: number
  protected pyramid: EnvelopePyramid | null = null
  protected isPyramidStale = false
  /** The ranges last read, and of which version: an automatic axis asks at every change. */
  protected readonly knownRanges = { xVersion: -1, x: null as Domain | null, yVersion: -1, y: null as Domain | null }
  protected readonly listeners = new Set<() => void>()

  constructor({ x, y, start = 0, step = 1, capacity }: SampleSeriesOptions) {
    this.start = start
    this.step = step
    if (!(step > 0)) throw new Error(`SampleSeries: step must be above 0, not ${step}.`)

    if (capacity !== undefined) {
      if (x !== undefined || y !== undefined) throw new Error('SampleSeries: give either arrays (x, y) or a capacity to append to, not both.')

      if (!(capacity >= 1) || capacity > HIGHEST_INDEX / 4) throw new Error(`SampleSeries: capacity must be from 1 to ${HIGHEST_INDEX / 4}, not ${capacity}.`)

      const size = 2 ** Math.ceil(Math.log2(capacity))

      this.capacity = size
      this.mask = size - 1
      this.x = new Float64Array(size)
      this.y = new Float64Array(size)

      return
    }

    if (y === undefined) throw new Error('SampleSeries: give the samples as y (and x), or a capacity to append to.')

    if (x !== undefined && x.length !== y.length) throw new Error(`SampleSeries: x has ${x.length} values and y has ${y.length}: give one of each per sample.`)

    this.capacity = null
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

  /** Where a sample is stored: it stays there until a stream overwrites it with the one `capacity` later. */
  getSlot(index: number): number {
    return index & this.mask
  }

  /** Calls `listener` after every change of the samples. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** Adds one sample. Only for a series made with a `capacity`. */
  append(x: number, y: number): void {
    this.write(x, y)
    this.commit(1)
  }

  /** Adds several samples and tells the marks once. Only for a series made with a `capacity`. */
  appendMany(x: NumberList, y: NumberList): void {
    if (x.length !== y.length) throw new Error(`SampleSeries: x has ${x.length} values and y has ${y.length}: give one of each per sample.`)

    // Of more than the series keeps, only the last ones, numbered as if the others had been there
    const from = Math.max(0, y.length - this.requireCapacity())

    if (from > 0) {
      this.endIndex += from
      this.firstIndex = this.endIndex
    }

    for (let i = from; i < y.length; i++) this.write(x[i]!, y[i]!)

    this.commit(y.length - from)
  }

  /** Forgets every sample of a series made with a `capacity`. */
  clear(): void {
    this.requireCapacity()
    this.firstIndex = 0
    this.endIndex = 0
    this.sorted = true
    this.pyramid = null
    this.rewrites++
    this.changed()
  }

  /** Says that the arrays given to the constructor were written to in place. */
  touch(): void {
    this.sorted = this.x === null || this.capacity !== null || isAscending(this.x)
    this.isPyramidStale = true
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

  protected findXRange(): Domain | null {
    if (this.length === 0) return null

    if (this.sorted) return [this.getX(this.firstIndex), this.getX(this.endIndex - 1)]

    return this.scanRange(index => this.getX(index), this.firstIndex, this.endIndex)
  }

  protected findYRange(): Domain | null {
    const level = this.readPyramid()?.levels.at(-1)

    if (level === undefined) return this.scanRange(index => this.getY(index), this.firstIndex, this.endIndex)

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
        include(this.getY(low))
        include(this.getY(high))
      } else {
        // The oldest bucket of a stream, whose extreme is already forgotten or overwritten
        const from = Math.max(this.firstIndex, bucket << level.shift)

        for (let index = from; index < Math.min(this.endIndex, (bucket + 1) << level.shift); index++) include(this.getY(index))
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

  protected write(x: number, y: number): void {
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
    this.endIndex = index + 1
    if (this.length > capacity) this.firstIndex = this.endIndex - capacity
  }

  /** Adds the last `count` samples written to the pyramid, and tells the marks. */
  protected commit(count: number): void {
    if (!this.sorted) this.pyramid = null
    else if (this.pyramid !== null && !this.isPyramidStale) this.insertSamples(this.pyramid, this.endIndex - count)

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
    this.rewrites++
  }

  protected changed(): void {
    this.version++
    for (const listener of this.listeners) listener()
  }
}
