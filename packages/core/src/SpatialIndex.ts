import type { NumberList } from './SampleSeries.js'

/** The coordinates of points by slot, from 0 to `count`. A flat series has no z. */
export interface PointSource {
  readonly x: NumberList
  readonly y: NumberList
  readonly z: NumberList | null
  readonly count: number
}

/**
 * Whether what is looked for may be in a box, whose lowest x, y and z and then its highest are at `offset`. A yes too many
 * costs time, a no too many loses points.
 */
export type BoxTest = (boxes: Float64Array, offset: number) => boolean

const POINTS_PER_LEAF = 64
const NUMBERS_PER_BOX = 6
/** Points handled before the builder lets go: a millisecond or two. */
const CHUNK = 2 ** 16
/** Points looked at to find where most of them are. */
const SAMPLES = 2048
/** So few of the points stay out of that range: one far away must not squeeze all others into one cell. */
const OUTLIERS = 0.005
const DIGIT_BITS = 11
const DIGITS = 2 ** DIGIT_BITS
const PASSES = 3

/** Leaves a gap between the lowest 16 bits, for those of a second axis. @hot */
const spreadByOne = (value: number): number => {
  let bits = value

  bits = (bits | (bits << 8)) & 0x00ff00ff
  bits = (bits | (bits << 4)) & 0x0f0f0f0f
  bits = (bits | (bits << 2)) & 0x33333333

  return (bits | (bits << 1)) & 0x55555555
}

/** Leaves two gaps between the lowest 10 bits, for those of two more axes. @hot */
const spreadByTwo = (value: number): number => {
  let bits = value

  bits = (bits | (bits << 16)) & 0x030000ff
  bits = (bits | (bits << 8)) & 0x0300f00f
  bits = (bits | (bits << 4)) & 0x030c30c3

  return (bits | (bits << 2)) & 0x09249249
}

/** Which of `cells` a value falls in. @hot */
const findCell = (value: number, low: number, scale: number, cells: number): number => Math.max(0, Math.min(cells - 1, (value - low) * scale)) | 0

const findUsualRange = (values: NumberList, count: number, cells: number): readonly [low: number, scale: number] => {
  const step = Math.max(1, Math.floor(count / SAMPLES))
  const samples: number[] = []

  for (let slot = 0; slot < count; slot += step) if (Number.isFinite(values[slot]!)) samples.push(values[slot]!)

  samples.sort((first, second) => first - second)
  const edge = Math.floor(samples.length * OUTLIERS)
  const low = samples[edge] ?? 0
  const high = samples[samples.length - 1 - edge] ?? 0

  return [low, high > low ? cells / (high - low) : 0]
}

/**
 * Finds the points in a part of the plane or of space without looking at all of them: a tree of boxes over points sorted so that
 * neighbours lie next to each other. It holds places, not copies: one made from points that moved since is wrong.
 *
 * @internal
 */
export class SpatialIndex {
  protected readonly order: Uint32Array
  /** The box of node 1, the root, then of its two children, 2 and 3, and so on: a leaf is `leafCount` plus its number. */
  protected readonly boxes: Float64Array
  protected readonly leafCount: number

  protected constructor(order: Uint32Array) {
    this.order = order
    this.leafCount = 2 ** Math.ceil(Math.log2(Math.max(1, order.length / POINTS_PER_LEAF)))
    this.boxes = new Float64Array(this.leafCount * 2 * NUMBERS_PER_BOX)
  }

  /** Makes one in steps of a millisecond or two, so that a page can draw in between. */
  static *build(source: PointSource): Generator<void, SpatialIndex> {
    const order = yield* sortPoints(source)
    const index = new SpatialIndex(order)
    const { leafCount } = index
    const leavesPerChunk = Math.ceil(CHUNK / POINTS_PER_LEAF)

    for (let leaf = 0; leaf < leafCount; leaf += leavesPerChunk) {
      index.writeLeaves(source, leaf, Math.min(leafCount, leaf + leavesPerChunk))
      yield
    }

    index.joinBoxes()

    return index
  }

  /** The slots of the points in the boxes that pass, in no order, or null when there are more than `most`. */
  findSlots(isWanted: BoxTest, most: number): Uint32Array | null {
    const { boxes, leafCount, order } = this
    const waiting = [1]
    const leaves: number[] = []
    let total = 0

    while (waiting.length > 0) {
      const node = waiting.pop()!

      if (!isWanted(boxes, node * NUMBERS_PER_BOX)) continue

      if (node < leafCount) {
        waiting.push(node * 2, node * 2 + 1)
        continue
      }

      leaves.push(node - leafCount)
      total += this.findLeafStart(node - leafCount + 1) - this.findLeafStart(node - leafCount)
      if (total > most) return null
    }

    const slots = new Uint32Array(total)
    let written = 0

    for (const leaf of leaves) {
      const part = order.subarray(this.findLeafStart(leaf), this.findLeafStart(leaf + 1))

      slots.set(part, written)
      written += part.length
    }

    return slots
  }

  protected findLeafStart(leaf: number): number {
    return Math.floor((this.order.length * leaf) / this.leafCount)
  }

  /** @hot */
  protected writeLeaves({ x, y, z }: PointSource, from: number, to: number): void {
    for (let leaf = from; leaf < to; leaf++) {
      this.writeRange(x, leaf, 0)
      this.writeRange(y, leaf, 1)
      if (z !== null) this.writeRange(z, leaf, 2)
    }
  }

  /** How far the points of a leaf reach along an axis. @hot */
  protected writeRange(values: NumberList, leaf: number, axis: number): void {
    const { order, boxes, leafCount } = this
    const end = this.findLeafStart(leaf + 1)
    const offset = (leafCount + leaf) * NUMBERS_PER_BOX + axis
    let low = Infinity
    let high = -Infinity

    for (let i = this.findLeafStart(leaf); i < end; i++) {
      const value = values[order[i]!]!

      if (value < low) low = value

      if (value > high) high = value
    }

    boxes[offset] = low
    boxes[offset + 3] = high
  }

  /** @hot */
  protected joinBoxes(): void {
    const { boxes, leafCount } = this

    for (let node = leafCount - 1; node > 0; node--) {
      const offset = node * NUMBERS_PER_BOX
      const first = offset * 2
      const second = first + NUMBERS_PER_BOX

      for (let axis = 0; axis < 3; axis++) {
        boxes[offset + axis] = Math.min(boxes[first + axis]!, boxes[second + axis]!)
        boxes[offset + 3 + axis] = Math.max(boxes[first + 3 + axis]!, boxes[second + 3 + axis]!)
      }
    }
  }
}

/** The slots of all points without a NaN, along a curve that keeps neighbours together (Morton order). */
const sortPoints = function* (source: PointSource): Generator<void, Uint32Array> {
  const { count } = source
  const writer = new CodeWriter(source)

  for (let from = 0; from < count; from += CHUNK) {
    writer.write(from, Math.min(count, from + CHUNK))
    yield
  }

  let { codes, order }: { codes: Uint32Array; order: Uint32Array } = writer
  let [nextCodes, nextOrder]: [Uint32Array, Uint32Array] = [new Uint32Array(writer.count), new Uint32Array(writer.count)]

  for (let pass = 0; pass < PASSES; pass++) {
    const starts = findStarts(writer.tallies.subarray(pass * DIGITS, (pass + 1) * DIGITS))

    for (let from = 0; from < writer.count; from += CHUNK) {
      moveByDigit({ codes, order, nextCodes, nextOrder, starts, shift: pass * DIGIT_BITS }, from, Math.min(writer.count, from + CHUNK))
      yield
    }

    ;[codes, nextCodes] = [nextCodes, codes]
    ;[order, nextOrder] = [nextOrder, order]
  }

  return order.subarray(0, writer.count)
}

/** Writes the cell of each point as a number whose order is that of the curve, and how often each of its digits comes. */
class CodeWriter {
  readonly codes: Uint32Array
  readonly order: Uint32Array
  readonly tallies = new Uint32Array(DIGITS * PASSES)
  /** How many points have no NaN. */
  count = 0
  protected readonly source: PointSource
  protected readonly cells: number
  protected readonly ranges: readonly (readonly [low: number, scale: number])[]

  constructor(source: PointSource) {
    const { x, y, z, count } = source

    this.source = source
    this.codes = new Uint32Array(count)
    this.order = new Uint32Array(count)
    this.cells = z === null ? 2 ** 16 : 2 ** 10
    this.ranges = [x, y, z ?? []].map(values => findUsualRange(values, count, this.cells))
  }

  /** @hot */
  write(from: number, to: number): void {
    const { codes, order, tallies, cells, ranges } = this
    const { x, y, z } = this.source
    const lowX = ranges[0]![0]
    const scaleX = ranges[0]![1]
    const lowY = ranges[1]![0]
    const scaleY = ranges[1]![1]
    const lowZ = ranges[2]![0]
    const scaleZ = ranges[2]![1]

    for (let slot = from; slot < to; slot++) {
      const pointX = x[slot]!
      const pointY = y[slot]!
      const pointZ = z === null ? 0 : z[slot]!

      if (Number.isNaN(pointX) || Number.isNaN(pointY) || Number.isNaN(pointZ)) continue

      const cellX = findCell(pointX, lowX, scaleX, cells)
      const cellY = findCell(pointY, lowY, scaleY, cells)
      const code =
        (z === null
          ? spreadByOne(cellX) | (spreadByOne(cellY) << 1)
          : spreadByTwo(cellX) | (spreadByTwo(cellY) << 1) | (spreadByTwo(findCell(pointZ, lowZ, scaleZ, cells)) << 2)) >>> 0

      codes[this.count] = code
      order[this.count] = slot
      this.count++
      for (let pass = 0; pass < PASSES; pass++) {
        const digit = pass * DIGITS + ((code >>> (pass * DIGIT_BITS)) & (DIGITS - 1))

        tallies[digit] = tallies[digit]! + 1
      }
    }
  }
}

const findStarts = (tallies: Uint32Array): Uint32Array => {
  const starts = new Uint32Array(tallies.length)

  for (let digit = 1; digit < tallies.length; digit++) starts[digit] = starts[digit - 1]! + tallies[digit - 1]!

  return starts
}

interface DigitPass {
  readonly codes: Uint32Array
  readonly order: Uint32Array
  readonly nextCodes: Uint32Array
  readonly nextOrder: Uint32Array
  readonly starts: Uint32Array
  readonly shift: number
}

/** One pass of a radix sort over some of the points. @hot */
const moveByDigit = ({ codes, order, nextCodes, nextOrder, starts, shift }: DigitPass, from: number, to: number): void => {
  for (let i = from; i < to; i++) {
    const code = codes[i]!
    const digit = (code >>> shift) & (DIGITS - 1)
    const place = starts[digit]!

    starts[digit] = place + 1
    nextCodes[place] = code
    nextOrder[place] = order[i]!
  }
}
