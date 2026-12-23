import { attribute, clamp, length, max, min, mix, positionGeometry, select, varying, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, screenPixelSize, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'

/**
 * The surface between a line and a base, one piece per segment. `style`: the base's y (less the mesh's origin), the alpha at
 * the base, how many pixels from it `paint`'s alpha is reached, and 1 when each segment has a base of its own (`segmentBase`). In a cartesian plot each piece covers its bounds
 * and its fragments cut the two edges, which keeps them smooth and right where the line crosses the base.
 */
export const readAreaMaterial = shareMaterial(() => {
  const { paint, style, polar } = meshUniforms
  const segment = attribute<'vec4'>('segment', 'vec4')
  const start = projectPosition(segment.xy)
  const end = projectPosition(segment.zw)
  const ownBase = attribute<'vec2'>('segmentBase', 'vec2')
  const bases = select(style.w.greaterThan(0.5), ownBase, vec2(style.x, style.x))
  const baseStart = projectPosition(vec2(segment.x, bases.x))
  const baseEnd = projectPosition(vec2(segment.z, bases.y))
  const isPolar = polar.z.greaterThan(0.5)
  const across = positionGeometry.x.mul(0.5).add(0.5)
  const up = positionGeometry.y.mul(0.5).add(0.5)
  const top = min(min(start.y, end.y), min(baseStart.y, baseEnd.y)).sub(1)
  const bottom = max(max(start.y, end.y), max(baseStart.y, baseEnd.y)).add(1)
  const box = vec2(mix(start.x, end.x, across), mix(top, bottom, up))
  const pixels = select(isPolar, mix(mix(baseStart, baseEnd, across), mix(start, end, across), up), box)

  const point = varying(pixels)
  const lineY = varying(mix(start.y, end.y, across))
  const baseY = varying(mix(baseStart.y, baseEnd.y, across))
  const fromBase = varying(select(isPolar, up, 0))
  const pixelSize = screenPixelSize(point)
  const upper = min(lineY, baseY)
  const lower = max(lineY, baseY)

  // The slope makes a steep edge's coverage as wide as a flat one's, but never wider than the edge's own height: hundreds of
  // steep ones side by side would show as stripes
  const softnessOf = (from: Node<'vec2'>, to: Node<'vec2'>): Node<'float'> => {
    const slope = varying(length(to.sub(from)).div(max(to.x.sub(from.x).abs(), 1e-6)))
    const rise = varying(to.y.sub(from.y).abs())

    return min(pixelSize.mul(slope), rise.add(pixelSize))
  }

  const lineSoftness = softnessOf(start, end)
  const baseSoftness = softnessOf(baseStart, baseEnd)
  const isAbove = lineY.lessThan(baseY)
  const inside = clamp(
    point.y
      .sub(upper)
      .div(select(isAbove, lineSoftness, baseSoftness))
      .add(0.5),
    0,
    1,
  ).mul(
    clamp(
      lower
        .sub(point.y)
        .div(select(isAbove, baseSoftness, lineSoftness))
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
