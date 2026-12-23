import { DoubleSide } from 'three'
import { type Node, NodeMaterial } from 'three/webgpu'

import { toPlotSpace } from '../nodes/plotNodes.js'

/**
 * A material that places vertices in plot pixels and writes the final colour. No lights, fog or depth: marks paint in order.
 * @example
 *
 * @internal
 */
export const createPlotMaterial = (name: string, pixels: Node<'vec2'>, color: Node<'vec4'>): NodeMaterial => {
  const material = new NodeMaterial()

  material.name = `plotkit-${name}`
  material.positionNode = toPlotSpace(pixels)
  material.fragmentNode = color
  material.transparent = true
  material.depthWrite = false
  // Seen from behind when a scene turns the plot around
  material.side = DoubleSide

  return material
}

/**
 * Makes a material the first time it is asked for, then gives the same one to every mesh, and with it one pipeline.
 * @example
 *
 * @internal
 */
export const shareMaterial = (create: () => NodeMaterial): (() => NodeMaterial) => {
  let material: NodeMaterial | null = null

  return () => (material ??= create())
}
