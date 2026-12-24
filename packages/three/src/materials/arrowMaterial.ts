import { attribute, clamp, cos, dot, float, length, max, min, normalize, positionGeometry, select, sin, sqrt, step, varying, vec2, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, screenPixelSize, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'
import { readRampColor } from './rampAtlas.js'

/** The size of a head, in widths of its shaft: how long, and half as wide. An arrow shorter than `shortest` heads is smaller as a whole. */
export const HEAD = { length: 4.2, halfWidth: 1.8, shortest: 1.8 } as const

/** Which way a direction (a small step along x and y, as positions) goes on screen. */
const projectDirection = (center: Node<'vec2'>, direction: Node<'vec2'>): Node<'vec2'> => {
  const { projection, polar } = meshUniforms
  const straight = direction.mul(projection.xz)
  const at = center.mul(projection.xz).add(projection.yw)
  const outwards = vec2(cos(at.x), sin(at.x))
  const around = outwards.mul(straight.y).add(vec2(outwards.y.negate(), outwards.x).mul(at.y.mul(straight.x)))

  return select(polar.z.greaterThan(0.5), around, straight)
}

/**
 * Arrows. `style`: the length of the longest in pixels, how wide a shaft is, which part of the arrow is on its point (0 for the tail, 1 for
 * the tip), and the row of the ramp that colours by magnitude, below 0 for none. `detail`: 1 over the magnitude drawn at that length, 1 to
 * draw all of them as long, and 1 for heads alone. `valueRange`: the magnitude of the ramp's first colour, and 1 over its range.
 */
export const readArrowMaterial = shareMaterial(() => {
  const { paint, style, detail, valueRange } = meshUniforms
  const center = attribute<'vec2'>('center', 'vec2')
  const magnitude = attribute<'float'>('magnitude', 'float')
  const projected = projectDirection(center, attribute<'vec2'>('direction', 'vec2'))
  const isShown = step(1e-30, magnitude)
  const forwards = select(length(projected).greaterThan(0), normalize(projected), vec2(1, 0))
  const sideways = vec2(forwards.y.negate(), forwards.x)
  const reach = style.x.mul(select(detail.y.greaterThan(0.5), 1, min(magnitude.mul(detail.x), 1)))
  const headLength = style.y.mul(HEAD.length)
  const isHead = detail.z.greaterThan(0.5)
  const size = select(isHead, 1, min(reach.div(headLength.mul(HEAD.shortest)), 1))
  const long = select(isHead, headLength, reach)
  const head = headLength.mul(size)
  const halfHead = style.y.mul(HEAD.halfWidth).mul(size)
  const corner = positionGeometry.xy
  const along = corner.x.mul(0.5).add(0.5).mul(long.add(2)).sub(1)
  const across = corner.y.mul(halfHead.add(1))
  const pixels = projectPosition(center)
    .add(forwards.mul(along.sub(long.mul(style.z))))
    .add(sideways.mul(across))
    .mul(isShown)

  const point = varying(pixels)
  const place = varying(vec2(along, across))
  // The length, the head's, half its width and half the shaft's
  const shape = varying(vec4(long, head, halfHead, select(isHead, 0, style.y.mul(0.5).mul(sqrt(size)))))
  const pixelSize = screenPixelSize(point)
  const side = normalize(vec2(shape.z, shape.y))
  const neck = shape.x.sub(shape.y)
  const triangle = max(dot(vec2(place.x.sub(shape.x), place.y.abs()), side), neck.sub(place.x))
  const shaft = max(place.y.abs().sub(shape.w), max(place.x.negate(), place.x.sub(neck)))
  const distance = min(triangle, select(shape.w.greaterThan(0), shaft, float(1e3)))
  const coverage = clamp(distance.negate().div(pixelSize).add(0.5), 0, 1)
  const ramped = readRampColor(max(style.w, 0), magnitude.sub(valueRange.x).mul(valueRange.y))
  const color = varying(attribute<'vec4'>('color', 'vec4').mul(select(style.w.lessThan(0), vec4(1), ramped)))

  return createPlotMaterial('arrow', pixels, writeColor(color.rgb.mul(paint.rgb), color.a.mul(paint.a).mul(coverage).mul(clipToArea(point))))
})
