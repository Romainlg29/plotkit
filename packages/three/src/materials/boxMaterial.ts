import { attribute, clamp, length, max, min, positionGeometry, select, sign, varying, vec2 } from 'three/tsl'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, screenPixelSize, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'

/**
 * Rectangles between two corners. `style`: the corner radius in pixels, and 1 to keep the corners at the first y square, as
 * where a bar stands on its base. `paint` multiplies each one's colour.
 */
export const readBoxMaterial = shareMaterial(() => {
  const { paint, style } = meshUniforms
  const corners = attribute<'vec4'>('corners', 'vec4')
  const first = projectPosition(corners.xy)
  const second = projectPosition(corners.zw)
  const center = first.add(second).mul(0.5)
  const half = second.sub(first).abs().mul(0.5)
  const pixels = center.add(positionGeometry.xy.mul(half.add(1)))

  const point = varying(pixels)
  const flatCenter = varying(center)
  const flatHalf = varying(half)
  const color = varying(attribute<'vec4'>('color', 'vec4'))
  const pixelSize = screenPixelSize(point)
  const radius = min(style.x, min(flatHalf.x, flatHalf.y))
  const direction = varying(sign(second.y.sub(first.y)))
  // A square end is a round one pushed past the base, then cut there
  const pushed = select(style.y.greaterThan(0.5), radius, 0)
  const middle = flatCenter.sub(vec2(0, direction.mul(pushed).mul(0.5)))
  const outside = point
    .sub(middle)
    .abs()
    .sub(flatHalf.add(vec2(0, pushed.mul(0.5))))
    .add(radius)
  const distance = length(max(outside, vec2(0, 0)))
    .add(min(max(outside.x, outside.y), 0))
    .sub(radius)
  const pastBase = point.y.sub(varying(first.y)).mul(direction)
  const cut = select(pushed.greaterThan(0), clamp(pastBase.div(pixelSize).add(0.5), 0, 1), 1)
  const coverage = clamp(distance.negate().div(pixelSize).add(0.5), 0, 1).mul(cut)

  return createPlotMaterial('box', pixels, writeColor(color.rgb.mul(paint.rgb), color.a.mul(paint.a).mul(coverage).mul(clipToArea(point))))
})
