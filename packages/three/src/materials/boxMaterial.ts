import { abs, atan, attribute, clamp, cos, dot, float, length, max, min, positionGeometry, select, sign, sin, step, varying, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, screenPixelSize, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'

/** Past every edge: a whole ring has no ends to round or to smooth. */
const ENDLESS = 1e5

/**
 * The piece of a ring between two angles and two radii: a quad along its middle that covers it, and how to measure a
 * fragment against it as if it were unrolled, x along the arc and y outwards.
 */
const createSector = (corners: Node<'vec4'>) => {
  const { projection, polar } = meshUniforms
  const first = corners.xy.mul(projection.xz).add(projection.yw)
  const second = corners.zw.mul(projection.xz).add(projection.yw)
  const middle = first.x.add(second.x).mul(0.5)
  const halfAngle = min(abs(second.x.sub(first.x)).mul(0.5), Math.PI)
  const inner = max(min(first.y, second.y), 0)
  const outer = max(max(first.y, second.y), 0)
  const isWide = halfAngle.greaterThanEqual(Math.PI / 2)
  const near = select(isWide, outer.negate(), inner.mul(cos(halfAngle)))
  const reach = vec2(outer.sub(near).mul(0.5).add(1), select(isWide, outer, outer.mul(sin(halfAngle))).add(1))
  const outwards = vec2(cos(middle), sin(middle))
  const sideways = vec2(outwards.y.negate(), outwards.x)
  const pixels = polar.xy.add(outwards.mul(near.add(outer).mul(0.5).add(positionGeometry.x.mul(reach.x)))).add(sideways.mul(positionGeometry.y.mul(reach.y)))

  const flatOutwards = varying(outwards)
  const flatHalfAngle = varying(halfAngle)
  const flatInner = varying(inner)
  const flatOuter = varying(outer)

  return {
    pixels,
    // Upwards on a plain plot is outwards here, and upwards is negative
    baseSide: varying(sign(first.y.sub(second.y))),
    unroll: (point: Node<'vec2'>) => {
      const away = point.sub(polar.xy)
      const radius = max(length(away), 1e-4)
      const angle = atan(dot(away, vec2(flatOutwards.y.negate(), flatOutwards.x)), dot(away, flatOutwards))

      return {
        offset: vec2(angle.mul(radius), flatInner.add(flatOuter).mul(0.5).sub(radius)),
        half: vec2(select(flatHalfAngle.greaterThan(Math.PI - 1e-4), ENDLESS, flatHalfAngle.mul(radius)), flatOuter.sub(flatInner).mul(0.5)),
      }
    },
  }
}

/**
 * Rectangles between two corners, pieces of a ring in a polar plot. `style`: the corner radius, 1 to keep the corners at the
 * first corner square, as where a bar stands on its base, the gap between neighbours, and 1 for bars that go across.
 * `detail.x` is the shortest a bar gets. All in pixels; `paint` multiplies each one's colour.
 */
export const readBoxMaterial = shareMaterial(() => {
  const { paint, style, detail, polar } = meshUniforms
  const corners = attribute<'vec4'>('corners', 'vec4')
  const isPolar = polar.z.greaterThan(0.5)
  const isAcross = style.w.greaterThan(0.5)
  const sector = createSector(corners)
  const first = projectPosition(corners.xy)
  const second = projectPosition(corners.zw)
  const center = first.add(second).mul(0.5)
  const shortest = detail.x.mul(0.5)
  const half = max(second.sub(first).abs().mul(0.5), select(isAcross, vec2(shortest, 0), vec2(0, shortest)))
  const pixels = select(isPolar, sector.pixels, center.add(positionGeometry.xy.mul(half.add(1))))

  const point = varying(pixels)
  const color = varying(attribute<'vec4'>('color', 'vec4'))
  const pixelSize = screenPixelSize(point)
  const unrolled = sector.unroll(point)
  const offset = select(isPolar, unrolled.offset, point.sub(varying(center)))
  const whole = select(isPolar, unrolled.half, varying(half))
  // Neighbours share the gap, so each gives up half of it
  const sides = max(whole.sub(vec2(style.z, 0).mul(0.5)), 0)
  const ends = max(whole.sub(vec2(0, style.z).mul(0.5)), 0)
  const box = select(isAcross, ends, sides)
  const radius = min(style.x, min(box.x, box.y))
  const direction = select(isPolar, vec2(0, sector.baseSide), varying(sign(second.sub(first)))).mul(select(isAcross, vec2(1, 0), vec2(0, 1)))
  // A square end is a round one pushed past the base, then cut there
  const pushed = radius.mul(step(0.5, style.y))
  const outside = offset
    .add(direction.mul(pushed).mul(0.5))
    .abs()
    .sub(box.add(direction.abs().mul(pushed).mul(0.5)))
    .add(radius)
  const distance = length(max(outside, vec2(0, 0)))
    .add(min(max(outside.x, outside.y), 0))
    .sub(radius)
  const pastBase = dot(offset, direction).add(dot(box, direction.abs()))
  const cut = select(pushed.greaterThan(0), clamp(pastBase.div(pixelSize).add(0.5), 0, 1), float(1))
  const coverage = clamp(distance.negate().div(pixelSize).add(0.5), 0, 1).mul(cut)

  return createPlotMaterial('box', pixels, writeColor(color.rgb.mul(paint.rgb), color.a.mul(paint.a).mul(coverage).mul(clipToArea(point))))
})
