import { cameraProjectionMatrix, modelViewMatrix, step, uniform, vec3, vec4 } from 'three/tsl'
import { Matrix4, Vector4 } from 'three'
import type { Node, UniformNode } from 'three/webgpu'

import { meshUniforms } from './meshUniforms.js'
import type { PlotMesh3D } from './PlotMesh3D.js'

type VectorName = 'boxScale' | 'boxOffset' | 'light' | 'selectedLow' | 'selectedHigh'

const readFromMesh = (name: VectorName): UniformNode<'vec4', Vector4> =>
  uniform(new Vector4()).onObjectUpdate(({ object }) => (object as unknown as PlotMesh3D)[name])

/**
 * The numbers of the `PlotMesh3D` being drawn, as shader nodes, beside those of `meshUniforms`.
 *
 * @example
 * ```ts
 * import { meshUniforms3D } from '@plotkit/three/nodes'
 * import { dot, vec3 } from 'three/tsl'
 * const brightness = dot(vec3(0, 0, 1), meshUniforms3D.light.xyz)
 * ```
 */
export const meshUniforms3D: Readonly<Record<VectorName, Node<'vec4'>> & { toPixels: Node<'mat4'> }> = {
  toPixels: /* @__PURE__ */ uniform(new Matrix4()).onObjectUpdate(({ object }) => (object as unknown as PlotMesh3D).toPixels),
  boxScale: /* @__PURE__ */ readFromMesh('boxScale'),
  boxOffset: /* @__PURE__ */ readFromMesh('boxOffset'),
  light: /* @__PURE__ */ readFromMesh('light'),
  selectedLow: /* @__PURE__ */ readFromMesh('selectedLow'),
  selectedHigh: /* @__PURE__ */ readFromMesh('selectedHigh'),
}

/**
 * Where a position (x, y and z less the mesh's origins) is in the box of the plot: from 0 to 1 along each axis when it shows.
 *
 * @example
 * ```ts
 * import { placeInBox, projectBox } from '@plotkit/three/nodes'
 * import { attribute } from 'three/tsl'
 * const projected = projectBox(placeInBox(attribute<'vec3'>('center', 'vec3')))
 * ```
 */
export const placeInBox = (position: Node<'vec3'>): Node<'vec3'> => position.mul(meshUniforms3D.boxScale.xyz).add(meshUniforms3D.boxOffset.xyz)

/**
 * Where a place in the box shows: pixels from the plot's top left and a depth, all three times the fourth number. Divide by it
 * for a symbol of a set size; hand it to `toClipSpace` as it is for a shape.
 *
 * @example
 * ```ts
 * import { projectBox } from '@plotkit/three/nodes'
 * import { vec3 } from 'three/tsl'
 * const projected = projectBox(vec3(0.5, 0.5, 0))
 * const pixels = projected.xy.div(projected.w)
 * ```
 */
export const projectBox = (place: Node<'vec3'>): Node<'vec4'> => meshUniforms3D.toPixels.mul(vec4(place, 1))

/**
 * The `vertexNode` for what `projectBox` gave.
 *
 * @example
 * ```ts
 * import { projectBox, toClipSpace } from '@plotkit/three/nodes'
 * import { positionGeometry } from 'three/tsl'
 * import { NodeMaterial } from 'three/webgpu'
 * const material = new NodeMaterial()
 * material.vertexNode = toClipSpace(projectBox(positionGeometry))
 * ```
 */
export const toClipSpace = (projected: Node<'vec4'>): Node<'vec4'> =>
  cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(projected.x, meshUniforms.surface.x.mul(projected.w).sub(projected.y), projected.zw)))

/** So that a line along an edge of the box is not cut by rounding. */
const EDGE = 1e-4

/**
 * 1 for a place inside the box and 0 for one outside it.
 *
 * @example
 * ```ts
 * import { isInBox } from '@plotkit/three/nodes'
 * import { vec3 } from 'three/tsl'
 * const visible = isInBox(vec3(0.5, 0.5, 2)) // 0
 * ```
 */
export const isInBox = (place: Node<'vec3'>): Node<'float'> => {
  const inside = step(vec3(-EDGE), place).mul(step(place, vec3(1 + EDGE)))

  return inside.x.mul(inside.y).mul(inside.z)
}
