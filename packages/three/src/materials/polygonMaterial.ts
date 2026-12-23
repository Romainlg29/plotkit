import { attribute, clamp, fwidth, max, min, positionGeometry, varying } from 'three/tsl'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'

/** Triangles of a filled ring. `edge` runs from 0 on a triangle's outer edges to 1, and is 1 along the edges two triangles share. */
export const readPolygonMaterial = shareMaterial(() => {
  const { paint } = meshUniforms
  const pixels = projectPosition(positionGeometry.xy)
  const point = varying(pixels)
  const edge = varying(attribute<'vec3'>('edge', 'vec3'))
  const softness = max(fwidth(edge), 1e-6)
  const covered = clamp(edge.div(softness), 0, 1)

  return createPlotMaterial('polygon', pixels, writeColor(paint.rgb, paint.a.mul(min(covered.x, min(covered.y, covered.z))).mul(clipToArea(point))))
})
