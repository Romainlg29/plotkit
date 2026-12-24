import { Matrix4, Vector4 } from 'three'

import type { PlotFrame3D } from '../PlotFrame.js'
import { PlotMesh } from './PlotMesh.js'

/** What the positions of a 3D mesh are less, so that large values keep their digits on the GPU. */
export interface MeshOrigin {
  originX?: number
  originY?: number
  originZ?: number
}

/** Further than any view shows, and safe in a shader, where infinity is not. */
export const EVERYWHERE = 1e30

/** How high the light stands over the reader's line of sight, and how far to the left. */
const LIGHT_UP = 0.7
const LIGHT_LEFT = 0.45

/**
 * A mesh drawn in a 3D plot. As with `PlotMesh`, what its shader reads is on the mesh, so marks of a kind share a material and
 * turning the plot writes a few numbers. `applyFrame3D` fills in the first four.
 *
 * @example
 * ```ts
 * import { PlotMesh3D } from '@plotkit/three/nodes'
 * import { PlaneGeometry } from 'three'
 * import { NodeMaterial } from 'three/webgpu'
 * const mesh = new PlotMesh3D(new PlaneGeometry(2, 2), new NodeMaterial())
 * ```
 */
export class PlotMesh3D extends PlotMesh {
  /** From a place in the box to pixels, depth and what to divide them by. */
  readonly toPixels = new Matrix4()
  /** From positions along the three views to a place in the box, from 0 to 1: multiply, then add. */
  readonly boxScale = new Vector4(1, 1, 1, 0)
  readonly boxOffset = new Vector4()
  /** Where the light comes from, along x, y and z. */
  readonly light = new Vector4(0, 0, 1, 0)
  /** For marks that let what is in a box stand out: its lowest corner and its highest, as places in the plot's box. Default: everything. */
  readonly selectedLow = new Vector4(-EVERYWHERE, -EVERYWHERE, -EVERYWHERE, 0)
  readonly selectedHigh = new Vector4(EVERYWHERE, EVERYWHERE, EVERYWHERE, 0)
}

/**
 * Points a 3D mesh's shader at the plot's current views and at where it is seen from. Call it in a mark's `draw`.
 *
 * @example
 * ```ts
 * import { Mark3D, type PlotFrame3D } from '@plotkit/three'
 * import { applyFrame3D, PlotMesh3D } from '@plotkit/three/nodes'
 * class CustomMark extends Mark3D {
 *   protected mesh: PlotMesh3D | null = null
 *   protected override draw(frame: PlotFrame3D): void {
 *     if (this.mesh !== null) applyFrame3D(this.mesh, frame, { originX: 10 })
 *   }
 * }
 * ```
 */
export const applyFrame3D = (mesh: PlotMesh3D, frame: PlotFrame3D, { originX = 0, originY = 0, originZ = 0 }: MeshOrigin = {}): void => {
  const { x, y, z } = frame

  applyBox(mesh, frame)
  mesh.boxScale.set(1 / (x.endPosition - x.startPosition), 1 / (y.endPosition - y.startPosition), 1 / (z.endPosition - z.startPosition), 0)
  mesh.boxOffset.set(
    (originX - x.startPosition) * mesh.boxScale.x,
    (originY - y.startPosition) * mesh.boxScale.y,
    (originZ - z.startPosition) * mesh.boxScale.z,
    0,
  )
}

/**
 * The same for a mesh whose positions are already places in the box, from 0 to 1, such as an axis.
 *
 * @internal
 */
export const applyBox = (mesh: PlotMesh3D, { space, width, height, linearOutput }: PlotFrame3D): void => {
  const { toward, up, right } = space

  mesh.toPixels.copy(space.matrix)
  mesh.boxScale.set(1, 1, 1, 0)
  mesh.boxOffset.set(0, 0, 0, 0)
  mesh.light
    .set(
      toward[0] + up[0] * LIGHT_UP - right[0] * LIGHT_LEFT,
      toward[1] + up[1] * LIGHT_UP - right[1] * LIGHT_LEFT,
      toward[2] + up[2] * LIGHT_UP - right[2] * LIGHT_LEFT,
      0,
    )
    .normalize()
  // Zoomed in, the box goes on past its area, up to the edges of the plot
  mesh.clip.set(0, 0, width, height)
  mesh.polar.set(0, 0, 0, 0)
  mesh.surface.set(height, linearOutput ? 1 : 0, 0, 0)
}
