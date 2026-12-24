import { attribute, cross, dot, float, length, min, mix, normalGeometry, normalize, positionGeometry, select, step, varying, vec3, vec4 } from 'three/tsl'

import type { Node } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea } from '../nodes/plotNodes.js'
import { isInBox, meshUniforms3D, placeInBox, projectBox } from '../nodes/spaceNodes.js'
import { HEAD } from './arrowMaterial.js'
import { shareSpaceMaterial, shadeFace } from './createSpaceMaterial.js'
import { readRampColor } from './rampAtlas.js'

/**
 * Arrows in space, round and lit. `style`, `detail` and `valueRange` begin as those of flat ones, with lengths in the units of the box's
 * proportions, which the last two of `detail` and the third of `valueRange` hold. A corner is a place around the shaft, in half widths,
 * and 0 at the tail, 1 at the neck or 2 at the tip.
 */
export const readArrow3DMaterial = shareSpaceMaterial('arrow-3d', () => {
  const { paint, style, detail, valueRange } = meshUniforms
  const proportions = vec3(detail.z, detail.w, valueRange.z)
  const magnitude = attribute<'float'>('magnitude', 'float')
  const center = placeInBox(attribute<'vec3'>('center', 'vec3'))
  const stretched = attribute<'vec3'>('direction', 'vec3').mul(meshUniforms3D.boxScale.xyz).mul(proportions)
  const forwards = select(length(stretched).greaterThan(0), normalize(stretched), vec3(0, 0, 1))
  const helper = select(forwards.z.abs().lessThan(0.9), vec3(0, 0, 1), vec3(1, 0, 0))
  const sideways = normalize(cross(helper, forwards))
  const upwards = cross(forwards, sideways)
  const turn = (local: Node<'vec3'>) => sideways.mul(local.x).add(upwards.mul(local.y)).add(forwards.mul(local.z))

  const long = style.x.mul(select(detail.y.greaterThan(0.5), 1, min(magnitude.mul(detail.x), 1)))
  const size = min(long.div(style.y.mul(HEAD.length * HEAD.shortest)), 1)
  const neck = long.sub(style.y.mul(HEAD.length).mul(size))
  const along = select(positionGeometry.z.lessThan(1.5), positionGeometry.z.mul(neck), long)
  const around = positionGeometry.xy.mul(style.y).mul(size).mul(0.5)
  const isShown = step(1e-30, magnitude).mul(isInBox(center))
  const offset = turn(vec3(around, along.sub(long.mul(style.z)))).mul(isShown)
  const projected = projectBox(center.add(offset.div(proportions)))
  const shown = varying(projected)
  const ramped = readRampColor(mix(0, style.w, step(0, style.w)), magnitude.sub(valueRange.x).mul(valueRange.y))
  const color = varying(attribute<'vec4'>('color', 'vec4').mul(select(style.w.lessThan(0), vec4(1), ramped))).mul(paint)

  return {
    projected,
    color: color.rgb.mul(shadeFace(dot(normalize(varying(turn(normalGeometry))), meshUniforms3D.light.xyz), float(1))),
    alpha: color.a.mul(varying(isShown)).mul(clipToArea(shown.xy.div(shown.w))),
  }
})
