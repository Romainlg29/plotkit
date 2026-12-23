import { attribute, clamp, dot, Fn, If, length, max, mix, mod, normalize, positionGeometry, select, varying, vec2 } from 'three/tsl'
import { InterpolationSamplingType } from 'three'
import type { Node } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, projectPosition, screenPixelSize, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'

const flat = <Type>(node: Node<Type>): Node<Type> => varying(node).setInterpolation(InterpolationSamplingType.FLAT)

const TIE_PIXELS = 0.1

/** How far along the segment from `start` to `end` the closest point to `point` is, from 0 to 1. */
const closestFraction = (point: Node<'vec2'>, start: Node<'vec2'>, end: Node<'vec2'>): Node<'float'> => {
  const along = end.sub(start)

  return clamp(dot(point.sub(start), along).div(max(dot(along, along), 1e-9)), 0, 1)
}

const distanceTo = (point: Node<'vec2'>, start: Node<'vec2'>, end: Node<'vec2'>): Node<'float'> =>
  length(point.sub(mix(start, end, closestFraction(point, start, end))))

/** How much of a pixel a dash covers, `distance` pixels along the line. */
const coverDash = (distance: Node<'float'>, pixelSize: Node<'float'>): Node<'float'> => {
  const { style, detail } = meshUniforms
  const halfDash = style.z.mul(0.5)
  const fromMiddle = mod(distance.add(detail.x), style.z.add(style.w)).sub(halfDash).abs()

  return clamp(halfDash.sub(fromMiddle).div(pixelSize).add(0.5), 0, 1)
}

/** A segment and the points around it, in plot pixels, and how far along its line it starts. */
interface StrokePlacement {
  readonly before: Node<'vec2'>
  readonly start: Node<'vec2'>
  readonly end: Node<'vec2'>
  readonly after: Node<'vec2'>
  readonly distance: Node<'float'>
}

/**
 * A quad along each segment, and the coverage of its fragments; `fraction` is how far a corner is along the segment. Neighbours share no pixel.
 * @example
 *
 * @internal
 */
export const createStrokeNodes = ({ before, start, end, after, distance: startsAt }: StrokePlacement) => {
  const { style } = meshUniforms
  const along = end.sub(start)
  const direction = select(length(along).greaterThan(1e-6), normalize(along), vec2(1, 0))
  const reach = style.x.add(1)
  const corner = positionGeometry.xy
  const pixels = mix(start, end, corner.x.mul(0.5).add(0.5))
    .add(direction.mul(corner.x).mul(reach))
    .add(vec2(direction.y.negate(), direction.x).mul(corner.y).mul(reach))

  const point = varying(pixels)
  const flatStart = flat(start)
  const flatEnd = flat(end)
  const flatBefore = flat(before)
  const flatAfter = flat(after)
  const flatDirection = flat(direction)
  const startDistance = flat(startsAt)

  const alpha = Fn(() => {
    const pixelSize = screenPixelSize(point).toVar()
    const distance = distanceTo(point, flatStart, flatEnd).toVar()
    // A line thinner than a pixel is a pixel wide and fainter, so it does not flicker
    const halfWidth = max(style.x, pixelSize.mul(0.5)).toVar()
    const covered = clamp(halfWidth.sub(distance).div(pixelSize).add(0.5), 0, 1)
      .mul(clamp(style.x.div(halfWidth), 0, 1))
      .mul(clipToArea(point))
      .toVar()
    const hasBefore = length(flatStart.sub(flatBefore)).greaterThan(0)
    const hasAfter = length(flatAfter.sub(flatEnd)).greaterThan(0)
    const alongPixels = dot(point.sub(flatStart), flatDirection).toVar()

    // Around a shared end both segments are as close. Each computes it slightly otherwise, and without the margin both could give the pixel up
    If(hasBefore.and(distanceTo(point, flatBefore, flatStart).lessThan(distance.sub(pixelSize.mul(TIE_PIXELS)))), () => {
      covered.assign(0)
    })
    If(hasAfter.and(distanceTo(point, flatEnd, flatAfter).lessThanEqual(distance)), () => {
      covered.assign(0)
    })
    If(style.y.greaterThan(0.5), () => {
      If(hasBefore.not(), () => {
        covered.mulAssign(clamp(alongPixels.div(pixelSize).add(0.5), 0, 1))
      })
      If(hasAfter.not(), () => {
        covered.mulAssign(clamp(length(flatEnd.sub(flatStart)).sub(alongPixels).div(pixelSize).add(0.5), 0, 1))
      })
    })
    If(style.w.greaterThan(0), () => {
      covered.mulAssign(coverDash(startDistance.add(max(alongPixels, 0)), pixelSize))
    })

    return covered
  })()

  return { pixels, fraction: corner.x.mul(0.5).add(0.5), alpha }
}

/**
 * Lines as one quad per segment, whose fragments measure their distance to it: smooth at any scale, round where segments
 * meet, any width. `style`: half the width, 1 for flat ends, then the dash and gap lengths (0 for a solid line).
 * `detail.x` is how far into the dashes the line starts. Neighbouring segments never paint the same pixel twice, so a
 * see-through line has no dark joints: each pixel belongs to the closest of its segment and the two around it.
 */
export const readStrokeMaterial = shareMaterial(() => {
  const { paint } = meshUniforms
  const startPair = attribute<'vec4'>('segmentStart', 'vec4')
  const endPair = attribute<'vec4'>('segmentEnd', 'vec4')
  const { pixels, alpha } = createStrokeNodes({
    before: projectPosition(startPair.xy),
    start: projectPosition(startPair.zw),
    end: projectPosition(endPair.xy),
    after: projectPosition(endPair.zw),
    distance: attribute<'float'>('segmentDistance', 'float'),
  })

  return createPlotMaterial('stroke', pixels, writeColor(paint.rgb, paint.a.mul(alpha)))
})
