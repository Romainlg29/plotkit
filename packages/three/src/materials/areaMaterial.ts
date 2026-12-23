import { attribute, clamp, length, max, min, mix, positionGeometry, select, varying, vec2 } from 'three/tsl'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, screenPixelSize, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'

/**
 * The surface between a line and a base, one piece per segment. `style`: the base's y (less the mesh's origin), the alpha at
 * the base, and how many pixels from the base `paint`'s alpha is reached. In a cartesian plot each piece covers its bounds
 * and its fragments cut the two edges, which keeps them smooth and right where the line crosses the base.
 */
export const readAreaMaterial = shareMaterial(() => {
  const { paint, style, polar } = meshUniforms
  const segment = attribute<'vec4'>('segment', 'vec4')
  const start = projectPosition(segment.xy)
  const end = projectPosition(segment.zw)
  const baseStart = projectPosition(vec2(segment.x, style.x))
  const baseEnd = projectPosition(vec2(segment.z, style.x))
  const isPolar = polar.z.greaterThan(0.5)
  const across = positionGeometry.x.mul(0.5).add(0.5)
  const up = positionGeometry.y.mul(0.5).add(0.5)
  const top = min(min(start.y, end.y), baseStart.y).sub(1)
  const bottom = max(max(start.y, end.y), baseStart.y).add(1)
  const box = vec2(mix(start.x, end.x, across), mix(top, bottom, up))
  const pixels = select(isPolar, mix(mix(baseStart, baseEnd, across), mix(start, end, across), up), box)

  const point = varying(pixels)
  const lineY = varying(mix(start.y, end.y, across))
  // The slope makes a steep edge's coverage as wide as a flat one's
  const slope = varying(length(end.sub(start)).div(max(end.x.sub(start.x).abs(), 1e-6)))
  // Never over more than the segment's own height: hundreds of steep ones side by side would show as stripes
  const rise = varying(end.y.sub(start.y).abs())
  const baseY = varying(baseStart.y)
  const fromBase = varying(select(isPolar, up, 0))
  const pixelSize = screenPixelSize(point)
  const upper = min(lineY, baseY)
  const lower = max(lineY, baseY)
  const lineSoftness = min(pixelSize.mul(slope), rise.add(pixelSize))
  const isAbove = lineY.lessThan(baseY)
  const inside = clamp(
    point.y
      .sub(upper)
      .div(select(isAbove, lineSoftness, pixelSize))
      .add(0.5),
    0,
    1,
  ).mul(
    clamp(
      lower
        .sub(point.y)
        .div(select(isAbove, pixelSize, lineSoftness))
        .add(0.5),
      0,
      1,
    ),
  )
  const height = select(isPolar, fromBase, clamp(point.y.sub(baseY).abs().div(max(style.z, 1)), 0, 1))
  const alpha = mix(style.y, paint.a, height)
    .mul(select(isPolar, 1, inside))
    .mul(clipToArea(point))

  return createPlotMaterial('area', pixels, writeColor(paint.rgb, alpha))
})
