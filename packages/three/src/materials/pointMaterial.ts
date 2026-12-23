import { attribute, clamp, float, length, max, min, mix, positionGeometry, select, step, varying, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, screenPixelSize, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'
import { readRampColor } from './rampAtlas.js'

/** Where the symbols go, in plot pixels, and what multiplies their radius. */
interface PointPlacement {
  readonly center: Node<'vec2'>
  readonly scale: Node<'float'>
  /** Default: each point's own. */
  readonly color?: Node<'vec4'>
  /** 0 for a point to leave out. Default: 1. */
  readonly isShown?: Node<'float'>
}

/**
 * A quad around each point, and the colour and coverage of its fragments. `offset` is the fragment's place from the centre, as a part of the radius.
 * @example
 *
 * @internal
 */
export const createPointNodes = ({ center, scale, color: ownColor = attribute<'vec4'>('color', 'vec4'), isShown = float(1) }: PointPlacement) => {
  const { paint, style, detail } = meshUniforms
  const size = attribute<'float'>('size', 'float')
  const radius = style.x.mul(size).mul(scale)
  // The corners of a diamond as large as the circle lie further out
  const reach = select(style.y.sub(2).abs().lessThan(0.5), Math.SQRT2, 1)
  const offset = positionGeometry.xy
    .mul(reach.mul(radius).add(style.z.mul(0.5)).add(1))
    .mul(step(0, size))
    .mul(isShown)
  const pixels = center.add(offset)

  const point = varying(pixels)
  const flatOffset = varying(offset)
  const flatRadius = varying(radius)
  const color = varying(ownColor)
  const pixelSize = screenPixelSize(point)
  const away = flatOffset.abs()
  const square = max(away.x, away.y)
  const diamond = away.x.add(away.y).mul(Math.SQRT1_2)
  // y goes down: the tip is at the top, and the base half a radius below the middle
  const triangle = max(away.x.mul(Math.sqrt(3) / 2).sub(flatOffset.y.mul(0.5)), flatOffset.y).add(flatRadius.mul(0.5))
  const halfStroke = max(flatRadius.mul(0.15), 0.75)
  const dash = max(away.x, away.y.sub(halfStroke).add(flatRadius))
  const cross = min(dash, max(away.y, away.x.sub(halfStroke).add(flatRadius)))
  const isSymbol = (symbol: number) => style.y.lessThan(symbol + 0.5)
  const simple = select(isSymbol(0), length(flatOffset), select(isSymbol(1), square, diamond))
  const distance = select(isSymbol(2), simple, select(isSymbol(3), triangle, select(isSymbol(4), cross, dash))).sub(flatRadius)
  const halfOutline = style.z.mul(0.5)
  const outer = clamp(halfOutline.sub(distance).div(pixelSize).add(0.5), 0, 1)
  const outline = clamp(distance.add(halfOutline).div(pixelSize).add(0.5), 0, 1).mul(clamp(style.z.mul(1e6), 0, 1))
  const fill = color.mul(paint)

  return {
    pixels,
    color: mix(fill.rgb, detail.rgb, outline),
    alpha: mix(fill.a, detail.a.mul(paint.a), outline).mul(outer).mul(clipToArea(point)),
    offset: flatOffset.div(max(flatRadius, 1e-3)),
    outline,
  }
}

/**
 * Symbols around points. `style`: the radius in pixels (times each point's own, below 0 for none), the symbol (0 circle, 1 square, 2 diamond, 3 triangle,
 * 4 cross, 5 dash), the outline's width, whose colour is `detail`, and the row of the ramp that colours by `value`, below 0 for none. `paint`
 * multiplies each point's colour. A `value` outside the last two of `valueRange` hides its point.
 */
export const readPointMaterial = shareMaterial(() => {
  const { style, valueRange } = meshUniforms
  const value = attribute<'float'>('value', 'float')
  const rampColor = readRampColor(max(style.w, 0), value.sub(valueRange.x).mul(valueRange.y))
  const { pixels, color, alpha } = createPointNodes({
    center: projectPosition(attribute<'vec2'>('center', 'vec2')),
    scale: float(1),
    color: attribute<'vec4'>('color', 'vec4').mul(select(style.w.lessThan(0), vec4(1), rampColor)),
    isShown: step(valueRange.z, value).mul(step(value, valueRange.w)),
  })

  return createPlotMaterial('point', pixels, writeColor(color, alpha))
})
