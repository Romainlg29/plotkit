/**
 * Corners of a cell by number: bit 0 is one further along x, bit 1 along y, bit 2 up. Each face lists its own anticlockwise, seen from outside.
 */
const FACES: readonly (readonly [number, number, number, number])[] = [
  [0, 2, 3, 1],
  [4, 5, 7, 6],
  [0, 1, 5, 4],
  [2, 6, 7, 3],
  [0, 4, 6, 2],
  [1, 3, 7, 5],
]

/**
 * The edges of a cell: the corner each starts from, and the axis it goes along.
 *
 * @internal
 */
export const CELL_EDGES: readonly (readonly [corner: number, axis: number])[] = [0, 1, 2].flatMap(axis =>
  [0, 1, 2, 3, 4, 5, 6, 7].filter(corner => (corner & (1 << axis)) === 0).map(corner => [corner, axis] as const),
)

const findEdge = (first: number, second: number): number => {
  const start = Math.min(first, second)
  const axis = Math.log2(first ^ second)

  return CELL_EDGES.findIndex(edge => edge[0] === start && edge[1] === axis)
}

/**
 * Where the surface goes from each edge it crosses: on one of the two faces of the edge, to the crossing where the corners above the level
 * began. Two of those apart on one face are never joined there, and the cell behind it sees the same face, so no hole opens between them.
 */
const linkCrossings = (shape: number): Map<number, number> => {
  const isAbove = (corner: number): boolean => ((shape >> corner) & 1) === 1
  const links = new Map<number, number>()

  for (const face of FACES) {
    for (let i = 0; i < 4; i++) {
      const [corner, next] = [face[i]!, face[(i + 1) % 4]!]

      if (!isAbove(corner) || isAbove(next)) continue

      let first = i

      while (isAbove(face[(first + 3) % 4]!)) first = (first + 3) % 4

      links.set(findEdge(corner, next), findEdge(face[(first + 3) % 4]!, face[first]!))
    }
  }

  return links
}

/** Three edges per triangle, those above the level behind it. */
const listTriangles = (shape: number): number[] => {
  const links = linkCrossings(shape)
  const triangles: number[] = []

  while (links.size > 0) {
    const [start] = links.keys() as Iterable<number> as [number]
    const loop: number[] = []
    let edge: number | undefined = start

    while (edge !== undefined && links.has(edge)) {
      loop.push(edge)
      const next: number = links.get(edge)!

      links.delete(edge)
      edge = next
    }

    for (let i = 1; i + 1 < loop.length; i++) triangles.push(loop[0]!, loop[i + 1]!, loop[i]!)
  }

  return triangles
}

let cases: readonly Uint8Array[] | null = null

/**
 * The triangles of a cell for each set of corners above the level (marching cubes): worked out when first asked for, in about a millisecond.
 *
 * @internal
 */
export const readIsosurfaceCases = (): readonly Uint8Array[] =>
  (cases ??= Array.from({ length: 256 }, (_empty, shape) => Uint8Array.from(listTriangles(shape))))
