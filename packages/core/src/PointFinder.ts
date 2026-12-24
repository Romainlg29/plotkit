import type { PointShape } from './shapes.js'
import { type BoxTest, type PointSource, SpatialIndex } from './SpatialIndex.js'

/** Fewer points are looked through in less than a millisecond. */
const FEWEST_INDEXED = 50_000
/** Points that did not change for this many requests are worth an index: a stream's never are. */
const PATIENCE = 8
/** What a request may add to its frame while the index is being made, in milliseconds. */
const BUDGET = 3
/** Past this part of the points, looking at all of them in order is faster. */
const MOST_CANDIDATES = 1 / 16

/** The points of a series now. */
export interface FinderSource extends PointSource {
  /** Another one after every change. */
  readonly version: number
  readonly firstIndex: number
  readonly endIndex: number
  readonly mask: number
}

/**
 * Finds the points of a series in a part of the plane or of space, with an index once there is one.
 *
 * @internal
 */
export class PointFinder {
  protected index: SpatialIndex | null = null
  protected builder: Generator<void, SpatialIndex> | null = null
  protected version = -1
  protected requests = 0

  /** Makes the index now, whatever it takes. */
  build(source: FinderSource): void {
    this.follow(source)
    while (this.index === null) this.advance(source)
  }

  /** Makes a little of the index: call it with each request that would be faster with one. */
  prepare(source: FinderSource): void {
    if (source.count < FEWEST_INDEXED) return

    this.follow(source)
    if (this.index !== null || ++this.requests < PATIENCE) return

    const end = performance.now() + BUDGET

    while (this.index === null && performance.now() < end) this.advance(source)
  }

  /** The numbers of the points in the boxes that pass, in no order; null to look at every point. */
  findCandidates(source: FinderSource, isWanted: BoxTest): Uint32Array | null {
    this.follow(source)
    const slots = this.index?.findSlots(isWanted, source.count * MOST_CANDIDATES) ?? null

    if (slots === null) return null

    const { firstIndex, mask } = source

    // The first point has the slot after the last one's, in a stream that is full
    for (let i = 0; i < slots.length; i++) slots[i] = firstIndex + ((slots[i]! - firstIndex) & mask)

    return slots
  }

  /** The numbers of the points inside a shape, ascending. */
  findInside(source: FinderSource, shape: PointShape): number[] {
    const { bounds } = shape
    const candidates = this.findCandidates(
      source,
      (boxes, offset) =>
        boxes[offset]! <= bounds.x[1] &&
        boxes[offset + 1]! <= bounds.y[1] &&
        boxes[offset + 2]! <= bounds.z[1] &&
        boxes[offset + 3]! >= bounds.x[0] &&
        boxes[offset + 4]! >= bounds.y[0] &&
        boxes[offset + 5]! >= bounds.z[0],
    )

    const found = searchShape(source, shape, candidates)

    return candidates === null ? found : found.sort((first, second) => first - second)
  }

  protected follow({ version }: FinderSource): void {
    if (version === this.version) return

    this.version = version
    this.index = null
    this.builder = null
    this.requests = 0
  }

  protected advance(source: PointSource): void {
    this.builder ??= SpatialIndex.build(source)
    const { done, value } = this.builder.next()

    if (done !== true) return

    this.index = value
    this.builder = null
  }
}

const searchShape = ({ x, y, z, mask, firstIndex, endIndex }: FinderSource, shape: PointShape, candidates: Uint32Array | null): number[] => {
  const { bounds } = shape
  const [lowX, highX] = bounds.x
  const [lowY, highY] = bounds.y
  const [lowZ, highZ] = bounds.z
  const found: number[] = []
  const count = candidates === null ? endIndex - firstIndex : candidates.length

  for (let i = 0; i < count; i++) {
    const index = candidates === null ? firstIndex + i : candidates[i]!
    const slot = index & mask
    const pointX = x[slot]!
    const pointY = y[slot]!

    // Most points end here, and a NaN always does
    if (!(pointX >= lowX && pointX <= highX && pointY >= lowY && pointY <= highY)) continue

    const pointZ = z === null ? 0 : z[slot]!

    if (pointZ >= lowZ && pointZ <= highZ && shape.contains(pointX, pointY, pointZ)) found.push(index)
  }

  return found
}
