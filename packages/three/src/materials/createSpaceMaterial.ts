import { AddEquation, CustomBlending, DoubleSide, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor } from 'three'
import { sqrt } from 'three/tsl'
import { type Node, NodeMaterial } from 'three/webgpu'

import { encodeColor, fadeAlpha } from '../nodes/plotNodes.js'
import { toClipSpace } from '../nodes/spaceNodes.js'

/** What a mark of a 3D plot draws: where its corners show, as `projectBox` gives it, and the colour of its fragments. */
export interface SpaceShading {
  readonly projected: Node<'vec4'>
  readonly color: Node<'vec3'>
  readonly alpha: Node<'float'>
}

/**
 * Solid marks hide what is behind them in whatever order they paint; see-through ones paint over them. A solid edge covers
 * some of a pixel's four samples and blends into them: the root gives it, through both, the coverage the shader worked out.
 * @example
 *
 * @internal
 */
export const createSpaceMaterial = (name: string, { projected, color, alpha }: SpaceShading, isSolid: boolean): NodeMaterial => {
  const material = new NodeMaterial()

  material.name = `plotkit-${name}-${isSolid ? 'solid' : 'clear'}`
  material.vertexNode = toClipSpace(projected)
  material.fragmentNode = encodeColor(color, isSolid ? sqrt(fadeAlpha(alpha)) : fadeAlpha(alpha))
  material.side = DoubleSide
  material.depthWrite = isSolid
  material.transparent = !isSolid
  if (!isSolid) return material

  material.alphaToCoverage = true
  // Normal blending is off for a material that is not transparent, and those paint after the solid ones
  material.blending = CustomBlending
  material.blendEquation = AddEquation
  material.blendSrc = SrcAlphaFactor
  material.blendDst = OneMinusSrcAlphaFactor
  material.blendSrcAlpha = OneFactor
  material.blendDstAlpha = OneMinusSrcAlphaFactor

  return material
}

/**
 * Makes the solid and the see-through material of a kind of mark when each is first asked for, then gives the same ones to every mesh.
 * @example
 *
 * @internal
 */
export const shareSpaceMaterial = (name: string, createShading: (isSolid: boolean) => SpaceShading): ((isSolid: boolean) => NodeMaterial) => {
  const materials = new Map<boolean, NodeMaterial>()

  return isSolid => {
    let material = materials.get(isSolid)

    if (material === undefined) {
      material = createSpaceMaterial(name, createShading(isSolid), isSolid)
      materials.set(isSolid, material)
    }

    return material
  }
}

/**
 * How bright a face is that looks along `normal`, lit from beside the reader: never dark, so that its colour can still be read.
 * @example
 *
 * @internal
 */
export const shadeFace = (facing: Node<'float'>, strength: Node<'float'>): Node<'float'> => facing.max(0).mul(0.62).add(0.5).sub(1).mul(strength).add(1)
