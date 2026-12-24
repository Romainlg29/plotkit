import type { Domain, NumberList, SeriesWindow } from '@plotkit/core'
import type { Vector4 } from 'three'

/** What gives each of its samples a number. A `SampleSeries` does. */
export interface ValueSource {
  readonly firstIndex: number
  readonly length: number
  readonly hasValues: boolean
  getValue(index: number): number
  readValueRange(): Domain | null
}

/** What a sample without a value holds: below any range shown, and safe in a shader, where NaN is not. */
const NO_VALUE = -3e38
const LOWEST_VALUE = -1e38
const HIGHEST_VALUE = 1e38

/** The options of a mark that colours or filters its samples by a number. */
interface SampleValueOptions {
  readonly ramp?: unknown
  readonly values?: NumberList
  readonly valueRange?: Domain
  readonly filterRange?: Domain
}

/** The samples to write, by number, the second not included, and what knows the place of each in the target. */
interface WrittenSamples {
  readonly from: number
  readonly to: number
  readonly places: Pick<SeriesWindow, 'getPlace'>
}

/**
 * The number that each sample of a series is coloured or filtered by, for the GPU: less one of them, so that times keep their digits.
 *
 * @internal
 */
export class SampleValues {
  protected series: ValueSource | null = null
  protected list: NumberList | undefined
  protected target: Float32Array | null = null
  protected origin = 0

  /** Takes the samples of a series, with a list in the order of the data in place of their own values. Returns whether nothing written before counts. */
  follow(series: ValueSource, list: NumberList | undefined, target: Float32Array): boolean {
    if (list === undefined && !series.hasValues && series.length > 0) {
      throw new Error("A scatter's ramp and filterRange read a number per sample: give it `values`, or data with `values`.")
    }

    if (list !== undefined && list.length < series.length) throw new Error(`A scatter needs a value per sample: ${series.length}, not ${list.length}.`)

    const isOther = series !== this.series || list !== this.list || target !== this.target

    this.series = series
    this.list = list
    this.target = target

    return isOther
  }

  /** The value of a sample by its number; NaN when it has none. */
  read(index: number): number {
    const { series, list } = this

    if (series === null) return Number.NaN

    return list === undefined ? series.getValue(index) : list[index - series.firstIndex]!
  }

  /** Starts over from the first of the samples that has a value. */
  chooseOrigin({ from, to }: WrittenSamples): void {
    this.origin = 0
    for (let index = from; index < to; index++) {
      const value = this.read(index)

      if (!Number.isFinite(value)) continue

      this.origin = value

      return
    }
  }

  /** @hot */
  write({ from, to, places }: WrittenSamples): void {
    const { origin } = this
    const target = this.target!

    for (let index = from; index < to; index++) {
      const value = this.read(index)

      target[places.getPlace(index)] = Number.isNaN(value) ? NO_VALUE : value - origin
    }
  }

  /** Writes the range of the ramp and that of the filter. */
  applyTo(target: Vector4, { ramp, valueRange, filterRange }: SampleValueOptions): void {
    const [low, high] = ramp === undefined ? [0, 1] : (valueRange ?? this.readRange() ?? [0, 1])
    const { origin } = this

    const [first, last] = filterRange ?? [LOWEST_VALUE, HIGHEST_VALUE]

    // Without a filter every sample shows: those never written are 0
    target.set(
      low - origin,
      1 / (high - low || 1),
      Math.max(LOWEST_VALUE, Math.min(first, last) - origin),
      Math.min(HIGHEST_VALUE, Math.max(first, last) - origin),
    )
  }

  /** Whether the value of a sample is in a range. */
  isWithin(index: number, [first, last]: Domain): boolean {
    const value = this.read(index)

    return value >= Math.min(first, last) && value <= Math.max(first, last)
  }

  protected readRange(): Domain | null {
    return this.series === null ? null : readSampleRange(this.series, this.list)
  }
}

const listRanges = new WeakMap<object, Domain | null>()

const readListRange = (list: NumberList): Domain | null => {
  let range = listRanges.get(list)

  if (range !== undefined) return range

  let lowest = Infinity
  let highest = -Infinity

  for (let i = 0; i < list.length; i++) {
    if (list[i]! < lowest) lowest = list[i]!

    if (list[i]! > highest) highest = list[i]!
  }

  range = lowest <= highest ? [lowest, highest] : null
  listRanges.set(list, range)

  return range
}

/**
 * The lowest and highest number of a series, or of the list given in place of its own.
 * @example
 *
 * @internal
 */
export const readSampleRange = (series: ValueSource, list: NumberList | undefined): Domain | null =>
  list === undefined ? series.readValueRange() : readListRange(list)
