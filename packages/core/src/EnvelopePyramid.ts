/** The smallest bucket: below 4 samples a bucket's two extremes save nothing. */
const FIRST_SHIFT = 2
/** Levels stop once a whole series is this few buckets, fewer than a chart has pixels. */
const FEWEST_BUCKETS = 256

/** One level: buckets of `2 ** shift` samples, with the index of the lowest and highest sample of each, or -1 when it has none. */
export interface EnvelopeLevel {
  readonly shift: number
  /** Turns a bucket's number into its place in the arrays, which a stream overwrites in turn. */
  readonly mask: number
  readonly lowest: Int32Array
  readonly highest: Int32Array
}

/**
 * The lowest and highest sample of every bucket of 4, 8, 16… samples, so that a line of any length draws from a few points
 * per pixel and keeps every spike. Adding a sample updates a constant number of buckets on average.
 *
 * @internal
 */
export class EnvelopePyramid {
  readonly levels: EnvelopeLevel[] = []

  /** `capacity`: how many samples are kept. A stream's is a power of two, so its buckets are overwritten whole. */
  constructor(capacity: number) {
    for (let shift = FIRST_SHIFT; ; shift++) {
      const buckets = Math.ceil(capacity / 2 ** shift)

      if (buckets < FEWEST_BUCKETS) return

      const size = 2 ** Math.ceil(Math.log2(buckets))

      this.levels.push({ shift, mask: size - 1, lowest: new Int32Array(size).fill(-1), highest: new Int32Array(size).fill(-1) })
    }
  }

  /** The level whose buckets hold at most `samples` samples, or null when the samples themselves are few enough. */
  levelFor(samples: number): EnvelopeLevel | null {
    const shift = Math.floor(Math.log2(samples))

    if (shift < FIRST_SHIFT || this.levels.length === 0) return null

    return this.levels[Math.min(shift - FIRST_SHIFT, this.levels.length - 1)]!
  }

  /** Adds the samples `from` to `to` (not included) of `values`, whose sample `index` is at `index & mask`. @hot */
  insert(values: ArrayLike<number>, mask: number, from: number, to: number): void {
    const { levels } = this

    for (let index = from; index < to; index++) {
      // A sample that is no extreme of a bucket is none of the wider ones around it
      for (let depth = 0; depth < levels.length && widen(levels[depth]!, values, mask, index); depth++);
    }
  }

  /** Lowers every index by `offset`, a multiple of the capacity. */
  shiftIndices(offset: number): void {
    for (const { lowest, highest } of this.levels) {
      for (let slot = 0; slot < lowest.length; slot++) {
        if (lowest[slot]! >= 0) lowest[slot] = Math.max(-1, lowest[slot]! - offset)

        if (highest[slot]! >= 0) highest[slot] = Math.max(-1, highest[slot]! - offset)
      }
    }
  }
}

/** Adds one sample to its bucket of a level. Returns whether the bucket changed. @hot */
const widen = (level: EnvelopeLevel, values: ArrayLike<number>, mask: number, index: number): boolean => {
  const slot = (index >> level.shift) & level.mask
  const value = values[index & mask]!
  const isGap = Number.isNaN(value)

  if ((index & ((1 << level.shift) - 1)) === 0) {
    level.lowest[slot] = isGap ? -1 : index
    level.highest[slot] = level.lowest[slot]!

    return true
  }

  if (isGap) return false

  const lowest = level.lowest[slot]!
  const isLowest = lowest < 0 || value < values[lowest & mask]!
  const highest = level.highest[slot]!
  const isHighest = highest < 0 || value > values[highest & mask]!

  if (isLowest) level.lowest[slot] = index

  if (isHighest) level.highest[slot] = index

  return isLowest || isHighest
}
