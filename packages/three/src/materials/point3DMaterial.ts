import { attribute, dot, max, mix, select, sqrt, vec3, vec4 } from 'three/tsl'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { isInBox, placeInBox, projectBox } from '../nodes/spaceNodes.js'
import { shareSpaceMaterial, shadeFace } from './createSpaceMaterial.js'
import { createPointNodes } from './pointMaterial.js'

/** Lines and symbols stand this much in front of a surface they lie on. */
export const DEPTH_NUDGE = 0.004

/**
 * The symbols of a scatter around points of space, larger when nearer. `style.w` is 1 for a ball, which is a shaded circle.
 */
export const readPoint3DMaterial = shareSpaceMaterial('point-3d', () => {
  const { style } = meshUniforms
  const place = placeInBox(attribute<'vec3'>('center', 'vec3'))
  const projected = projectBox(place)
  const center = projected.xyz.div(projected.w)
  const { pixels, color, alpha, offset, outline } = createPointNodes({ center: center.xy, scale: projected.w.reciprocal() })
  const height = sqrt(max(dot(offset, offset).oneMinus(), 0))
  // Lit from above on the left; y goes down
  const facing = dot(vec3(offset, height), vec3(-0.35, -0.55, 0.76))
  const ball = color.mul(shadeFace(facing, outline.oneMinus())).add(facing.max(0).pow(24).mul(0.35).mul(outline.oneMinus()))

  return {
    // Outside the box all corners fall on one point, and nothing is drawn
    projected: vec4(mix(center.xy, pixels, isInBox(place)), center.z.add(DEPTH_NUDGE / 2), 1),
    color: select(style.w.greaterThan(0.5), ball, color),
    alpha,
  }
})
