import { abs, attribute, float, length, max, positionGeometry, select, sign, varying, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'

/**
 * Triangles of filled polygons, and a fringe around them that fades out over a device pixel, `style.x` pixels wide. It is placed
 * on screen, so an edge is as soft at any zoom and however thin its triangles are.
 */
const createFill = (name: string, color: Node<'vec4'>) => {
  const { projection, style } = meshUniforms
  const corner = projectPosition(positionGeometry.xy)
  const along = projectPosition(attribute<'vec2'>('neighbor', 'vec2')).sub(corner)
  const side = attribute<'float'>('side', 'float')
  // A flipped axis turns left into right
  const outwards = vec2(along.y.negate(), along.x)
    .div(max(length(along), 1e-6))
    .mul(side.negate())
    .mul(sign(projection.x.mul(projection.z)))
  const pixels = select(abs(side).greaterThan(0.5), corner.add(outwards.mul(style.x)), corner)
  const point = varying(pixels)
  const covered = varying(float(1).sub(abs(side)))

  return createPlotMaterial(name, pixels, writeColor(color.rgb, color.a.mul(covered).mul(clipToArea(point))))
}

/**
 *
 */
export const readPolygonMaterial = shareMaterial(() => createFill('polygon', meshUniforms.paint))

/** The same for many shapes in one mesh, each with its `color`, which `paint` multiplies. */
export const readShapeMaterial = shareMaterial(() => createFill('shapes', varying(attribute<'vec4'>('color', 'vec4')).mul(meshUniforms.paint)))
