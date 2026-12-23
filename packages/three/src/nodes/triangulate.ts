import { Float32BufferAttribute, BufferGeometry, ShapeUtils, type Vector2 } from 'three'

/** The corners of triangles. Those of the soft edge around a polygon also know the other end of their side. */
export interface TriangleLists {
  /** Three numbers each. */
  readonly positions: number[]
  /** Two numbers each: the other end of the side of the polygon a corner is on. */
  readonly neighbors: number[]
  /** 0 on the polygon, and 1 or -1 a pixel outside it, on the left or the right of the way to the neighbour. */
  readonly sides: number[]
}

/**
 * Lists to add triangles to.
 * @example
 *
 * @internal
 */
export const createTriangleLists = (): TriangleLists => ({ positions: [], neighbors: [], sides: [] })

const addCorner = ({ positions, neighbors, sides }: TriangleLists, corner: Vector2, neighbor: Vector2, side: number): void => {
  positions.push(corner.x, corner.y, 0)
  neighbors.push(neighbor.x, neighbor.y)
  sides.push(side)
}

/** A pixel around a ring that fades out: thin triangles have no room for a soft edge inside them. */
const addFringe = (lists: TriangleLists, ring: readonly Vector2[], isHole: boolean): number => {
  // Outside is on the right of a ring that turns left, and a hole's outside is within it
  const outside = ShapeUtils.isClockWise(ring) === isHole ? 1 : -1
  let count = 0

  for (const [i, start] of ring.entries()) {
    const end = ring[(i + 1) % ring.length]!

    if (start.equals(end)) continue

    addCorner(lists, start, end, 0)
    addCorner(lists, end, start, 0)
    addCorner(lists, end, start, -outside)
    addCorner(lists, start, end, 0)
    addCorner(lists, end, start, -outside)
    addCorner(lists, start, end, outside)
    count += 6
  }

  return count
}

/**
 * Adds the triangles of a polygon, its outline and then its holes, and of the soft edge around them. Returns how many corners
 * were added.
 * @example
 *
 * @internal
 */
export const addTriangles = (lists: TriangleLists, rings: readonly Vector2[][]): number => {
  const [outline, ...holes] = rings

  if (outline === undefined || outline.length < 3) return 0

  const corners = rings.flat()
  const triangles = ShapeUtils.triangulateShape(outline, holes)

  for (const index of triangles.flat()) addCorner(lists, corners[index]!, corners[index]!, 0)

  return rings.reduce((count, ring, i) => count + addFringe(lists, ring, i > 0), triangles.length * 3)
}

/**
 * The triangles as the shape materials read them.
 * @example
 *
 * @internal
 */
export const createTriangleGeometry = ({ positions, neighbors, sides }: TriangleLists): BufferGeometry =>
  new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('neighbor', new Float32BufferAttribute(neighbors, 2))
    .setAttribute('side', new Float32BufferAttribute(sides, 1))
