import { type BufferGeometry, Mesh, Vector4 } from 'three'
import type { NodeMaterial } from 'three/webgpu'

/**
 * A mesh drawn in a plot. What its shader reads is on the mesh, not on its material, so every mark of a kind shares one
 * material and one compiled pipeline, and moving the view writes a few numbers. `applyFrame` fills in the first four.
 *
 * @example
 * ```ts
 * import { PlotMesh } from '@plotkit/three/nodes'
 * import { PlaneGeometry } from 'three'
 * import { NodeMaterial } from 'three/webgpu'
 * const mesh = new PlotMesh(new PlaneGeometry(2, 2), new NodeMaterial())
 * mesh.paint.set(1, 0, 0, 1)
 * ```
 */
export class PlotMesh extends Mesh<BufferGeometry, NodeMaterial> {
  /** Scale and offset of x, then of y: from positions to pixels, or to an angle and a radius in a polar plot. */
  readonly projection = new Vector4(1, 0, 1, 0)
  /** The centre of a polar plot in pixels, 1 in the third place when the plot is polar, and how faded the mark is in the fourth. */
  readonly polar = new Vector4()
  /** The part of the plot that shows: left, top, right, bottom, in pixels from the top left. */
  readonly clip = new Vector4()
  /** The plot's height in pixels, 1 when colours are written in linear light, and the inner and outer radius of a polar plot. */
  readonly surface = new Vector4()
  /** Red, green, blue, alpha, in sRGB. */
  readonly paint = new Vector4(1, 1, 1, 1)
  /** Two more groups of numbers whose meaning is the material's. */
  readonly style = new Vector4()
  readonly detail = new Vector4()
  /** For marks coloured or filtered by a number: that of the ramp's first colour, 1 over the range, then the lowest and the highest shown. */
  readonly valueRange = new Vector4()

  constructor(geometry: BufferGeometry, material: NodeMaterial) {
    super(geometry, material)
    // The shader places the vertices: their own bounds mean nothing
    this.frustumCulled = false
  }

  /** Nothing to hit: a plot finds its samples from its data. */
  override raycast(): void {}
}
