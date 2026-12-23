import { attribute, clamp, length, max, mix, positionGeometry, select, step, varying } from 'three/tsl'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, screenPixelSize, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'

/**
 * Symbols around points. `style`: the radius in pixels (times each point's own, below 0 for none), the symbol (0 circle, 1 square, 2 diamond)
 * and the outline's width, whose colour is `detail`. `paint` multiplies each point's colour.
 */
export const readPointMaterial = shareMaterial(() => {
  const { paint, style, detail } = meshUniforms
  const size = attribute<'float'>('size', 'float')
  const radius = style.x.mul(size)
  const offset = positionGeometry.xy.mul(radius.add(style.z.mul(0.5)).add(1)).mul(step(0, size))
  const pixels = projectPosition(attribute<'vec2'>('center', 'vec2')).add(offset)

  const point = varying(pixels)
  const flatOffset = varying(offset)
  const flatRadius = varying(radius)
  const color = varying(attribute<'vec4'>('color', 'vec4'))
  const pixelSize = screenPixelSize(point)
  const away = flatOffset.abs()
  const square = max(away.x, away.y)
  const diamond = away.x.add(away.y).mul(Math.SQRT1_2)
  const distance = select(style.y.lessThan(0.5), length(flatOffset), select(style.y.lessThan(1.5), square, diamond)).sub(flatRadius)
  const halfOutline = style.z.mul(0.5)
  const outer = clamp(halfOutline.sub(distance).div(pixelSize).add(0.5), 0, 1)
  const outline = clamp(distance.add(halfOutline).div(pixelSize).add(0.5), 0, 1).mul(clamp(style.z.mul(1e6), 0, 1))
  const fill = color.mul(paint)

  return createPlotMaterial(
    'point',
    pixels,
    writeColor(mix(fill.rgb, detail.rgb, outline), mix(fill.a, detail.a.mul(paint.a), outline).mul(outer).mul(clipToArea(point))),
  )
})
