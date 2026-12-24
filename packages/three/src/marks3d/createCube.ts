import type { InstanceShape } from '../nodes/InstanceBuffers.js'

/**
 * The corners of a cube from -1 to 1, with the way each face looks.
 * @example
 *
 * @internal
 */
export const createCube = (): InstanceShape => {
  const positions: number[] = []
  const normals: number[] = []
  const triangles: number[] = []

  for (let axis = 0; axis < 3; axis++) {
    for (const side of [-1, 1]) {
      const first = positions.length / 3

      for (const [across, up] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const corner = [0, 0, 0]
        const normal = [0, 0, 0]

        corner[axis] = side
        corner[(axis + 1) % 3] = across
        corner[(axis + 2) % 3] = up
        normal[axis] = side
        positions.push(...corner)
        normals.push(...normal)
      }

      triangles.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
  }

  return { positions, normals, triangles }
}
