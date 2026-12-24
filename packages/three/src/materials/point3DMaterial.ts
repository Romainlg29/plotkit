import { attribute, Discard, dot, Fn, max, mix, select, sqrt, step, vec3, vec4 } from 'three/tsl'
import type { NodeMaterial } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { UNSELECTED_OPACITY } from '../marks/pointColors.js'
import { isInBox, meshUniforms3D, placeInBox, projectBox } from '../nodes/spaceNodes.js'
import { shareSpaceMaterial, type SpaceShading, shadeFace } from './createSpaceMaterial.js'
import { createPointNodes } from './pointMaterial.js'

/** Lines and symbols stand this much in front of a surface they lie on. */
export const DEPTH_NUDGE = 0.004

/** Points at least this visible are those that stand out. */
const SELECTED_ALPHA = 0.5

/** The first number of a mesh's `valueRange`: which of the points it draws. */
export const POINT_PASS = { all: 0, selected: 1, others: 2 } as const

const createShading = (): SpaceShading => {
  const { style, valueRange } = meshUniforms
  const { selectedLow, selectedHigh } = meshUniforms3D
  const place = placeInBox(attribute<'vec3'>('center', 'vec3'))
  const projected = projectBox(place)
  const center = projected.xyz.div(projected.w)
  const value = attribute<'float'>('value', 'float')
  const ownColor = attribute<'vec4'>('color', 'vec4')
  const within = step(selectedLow.xyz, place).mul(step(place, selectedHigh.xyz))
  const strength = mix(UNSELECTED_OPACITY, 1, within.x.mul(within.y).mul(within.z))
  const pointColor = vec4(ownColor.rgb, ownColor.a.mul(strength))
  const isSelected = step(SELECTED_ALPHA, pointColor.a)
  const isInPass = select(valueRange.x.lessThan(0.5), 1, select(valueRange.x.lessThan(1.5), isSelected, isSelected.oneMinus()))
  const { pixels, color, alpha, offset, outline } = createPointNodes({
    center: center.xy,
    scale: projected.w.reciprocal(),
    color: pointColor,
    isShown: step(valueRange.z, value).mul(step(value, valueRange.w)).mul(isInPass),
  })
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
}

/**
 * The symbols of a scatter around points of space, larger when nearer. `style.w` is 1 for a ball, which is a shaded circle. A `value`
 * outside the last two of `valueRange` hides its point. A mesh draws all points, or, by a `POINT_PASS`, those selected or the others.
 */
export const readPoint3DMaterial = shareSpaceMaterial('point-3d', createShading)

/** A fragment that shows less is no part of a symbol: it hides nothing. */
const LEAST_ALPHA = 0.01

const readFadedMaterials = shareSpaceMaterial('point-3d-faded', () => {
  const { projected, color, alpha } = createShading()
  const drawn = Fn(() => {
    Discard(alpha.lessThan(LEAST_ALPHA))

    return color
  })

  return { projected, color: drawn(), alpha }
})

const readHandleMaterials = shareSpaceMaterial('point-3d-handle', createShading)

/**
 * For symbols to take hold of, which nothing hides.
 * @example
 *
 * @internal
 */
export const readHandle3DMaterial = (): NodeMaterial => {
  const material = readHandleMaterials(false)

  material.depthTest = false

  return material
}

/**
 * For the points not selected: see-through, but hiding each other, or thousands of them would add up to a solid cloud.
 * @example
 *
 * @internal
 */
export const readFadedPoint3DMaterial = (): NodeMaterial => {
  const material = readFadedMaterials(false)

  material.depthWrite = true

  return material
}
