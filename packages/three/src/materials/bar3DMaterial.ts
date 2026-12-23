import { attribute, dot, float, mix, normalGeometry, positionGeometry, step, varying, vec3 } from 'three/tsl'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea } from '../nodes/plotNodes.js'
import { meshUniforms3D, placeInBox, projectBox } from '../nodes/spaceNodes.js'
import { shareSpaceMaterial, shadeFace } from './createSpaceMaterial.js'

/** Boxes that stand on the floor. `bar`: x, y, and the heights it goes between. `style`: half its width along x and y. */
export const readBar3DMaterial = shareSpaceMaterial('bar-3d', () => {
  const { paint, style } = meshUniforms
  const bar = attribute<'vec4'>('bar', 'vec4')
  const corner = positionGeometry.mul(vec3(style.xy, 1))
  const middle = placeInBox(vec3(bar.xy, 0))
  const height = mix(bar.z, bar.w, positionGeometry.z.mul(0.5).add(0.5))
  // Cut at the walls of the box, and gone once its middle is outside
  const isShown = step(0, middle.x).mul(step(middle.x, 1)).mul(step(0, middle.y)).mul(step(middle.y, 1))
  const place = placeInBox(vec3(bar.xy.add(corner.xy), height)).clamp(0, 1)
  const projected = projectBox(mix(vec3(middle.xy, 0), place, isShown))
  const shown = varying(projected)
  const color = varying(attribute<'vec4'>('color', 'vec4')).mul(paint)

  return {
    projected,
    color: color.rgb.mul(shadeFace(dot(varying(normalGeometry), meshUniforms3D.light.xyz), float(1))),
    alpha: color.a.mul(clipToArea(shown.xy.div(shown.w))),
  }
})
