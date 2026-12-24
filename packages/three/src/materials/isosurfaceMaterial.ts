import { BackSide, DoubleSide, FrontSide } from 'three'
import { attribute, dot, faceDirection, normalGeometry, normalize, positionGeometry, select, varying, vec4 } from 'three/tsl'
import type { NodeMaterial } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea } from '../nodes/plotNodes.js'
import { isInBox, meshUniforms3D, placeInBox, projectBox } from '../nodes/spaceNodes.js'
import { createSpaceMaterial, shadeFace } from './createSpaceMaterial.js'
import { readRampColor } from './rampAtlas.js'

/** A solid surface, or the half of a see-through one that faces the reader or looks away. */
export type IsosurfaceSide = 'solid' | 'front' | 'back'

const createMaterial = (side: IsosurfaceSide): NodeMaterial => {
  const { paint, style, detail, valueRange } = meshUniforms
  const place = placeInBox(positionGeometry)
  const projected = projectBox(place)
  const shown = varying(projected)
  // Towards the reader, on either side of it. An axis that goes the other way turns every triangle over
  const normal = normalize(varying(normalGeometry.mul(style.xyz)))
    .mul(faceDirection)
    .mul(style.w)
  const level = varying(attribute<'float'>('value', 'float')).sub(valueRange.x).mul(valueRange.y)
  const color = select(detail.x.lessThan(0), vec4(1), readRampColor(detail.x.max(0), level)).mul(paint)
  const material = createSpaceMaterial(
    'isosurface',
    {
      projected,
      color: color.rgb.mul(shadeFace(dot(normal, meshUniforms3D.light.xyz), detail.y)),
      alpha: color.a.mul(isInBox(varying(place))).mul(clipToArea(shown.xy.div(shown.w))),
    },
    side === 'solid',
  )

  material.side = { solid: DoubleSide, front: FrontSide, back: BackSide }[side]

  return material
}

const materials = new Map<IsosurfaceSide, NodeMaterial>()

/**
 * Triangles through a volume, placed by column, row and layer. `style`: what turns the slopes of its values into those of the box, and -1 when the axes mirror it. `detail`:
 * the row of the ramp that colours by `value`, below 0 for none, and how strong the shading is. `valueRange`: the value of the ramp's first
 * colour, and 1 over its range.
 *
 * @internal
 */
export const readIsosurfaceMaterial = (side: IsosurfaceSide): NodeMaterial => {
  const material = materials.get(side) ?? createMaterial(side)

  materials.set(side, material)

  return material
}
