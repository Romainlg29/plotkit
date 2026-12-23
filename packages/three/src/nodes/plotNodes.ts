import { cos, dFdx, dFdy, float, length, max, mix, select, sin, sRGBTransferEOTF, step, vec2, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { meshUniforms } from './meshUniforms.js'

const { projection, polar, clip, surface } = meshUniforms

/**
 * Where a position (x and y less the mesh's origins, as `applyFrame` was given them) lies in the plot, in pixels from its top
 * left. It is the same in a polar plot: x turns, y goes out from the centre.
 *
 * @example
 * ```ts
 * import { projectPosition } from '@plotkit/three/nodes'
 * import { attribute } from 'three/tsl'
 * const pixels = projectPosition(attribute<'vec2'>('sample', 'vec2'))
 * ```
 */
export const projectPosition = (position: Node<'vec2'>): Node<'vec2'> => {
  const straight = position.mul(projection.xz).add(projection.yw)
  const around = polar.xy.add(vec2(cos(straight.x), sin(straight.x)).mul(straight.y))

  return select(polar.z.greaterThan(0.5), around, straight)
}

/**
 * The `positionNode` for a point in pixels from the plot's top left: a plot is one unit per pixel, with y up as in three.js.
 *
 * @example
 * ```ts
 * import { toPlotSpace } from '@plotkit/three/nodes'
 * import { vec2 } from 'three/tsl'
 * import { NodeMaterial } from 'three/webgpu'
 * const material = new NodeMaterial()
 * material.positionNode = toPlotSpace(vec2(10, 20))
 * ```
 */
export const toPlotSpace = (pixels: Node<'vec2'>): Node<'vec3'> => vec3(pixels.x, surface.x.sub(pixels.y), 0)

/**
 * How large one screen pixel is at a point given in plot pixels: 1 on a plain plot, more or less when a scene scales or
 * tilts it. Edges as wide as this are smooth at any size.
 *
 * @example
 * ```ts
 * import { screenPixelSize } from '@plotkit/three/nodes'
 * import { uv } from 'three/tsl'
 * const softness = screenPixelSize(uv().mul(100))
 * ```
 */
export const screenPixelSize = (pixels: Node<'vec2'>): Node<'float'> => max(length(vec2(dFdx(pixels.x), dFdy(pixels.x))), 1e-6)

/**
 * 1 inside the plot's area and 0 outside, for a point in plot pixels.
 *
 * @example
 * ```ts
 * import { clipToArea } from '@plotkit/three/nodes'
 * import { uv } from 'three/tsl'
 * const visible = clipToArea(uv().mul(100))
 * ```
 */
export const clipToArea = (pixels: Node<'vec2'>): Node<'float'> => {
  const inBox = step(clip.x, pixels.x).mul(step(pixels.x, clip.z)).mul(step(clip.y, pixels.y)).mul(step(pixels.y, clip.w))
  const inCircle = step(length(pixels.sub(polar.xy)), surface.w.add(0.5))

  return inBox.mul(select(polar.z.greaterThan(0.5), inCircle, float(1)))
}

/**
 * The `fragmentNode` for an sRGB colour: as it is on a plot canvas, which blends as the page does, or in linear light in a
 * scene whose renderer converts at the end.
 *
 * @example
 * ```ts
 * import { meshUniforms, writeColor } from '@plotkit/three/nodes'
 * import { NodeMaterial } from 'three/webgpu'
 * const material = new NodeMaterial()
 * material.fragmentNode = writeColor(meshUniforms.paint.rgb, meshUniforms.paint.a)
 * ```
 */
export const writeColor = (color: Node<'vec3'>, alpha: Node<'float'>): Node<'vec4'> => encodeColor(color, fadeAlpha(alpha))

/**
 * What is left of an alpha when the mark is faded behind others.
 * @example
 *
 * @internal
 */
export const fadeAlpha = (alpha: Node<'float'>): Node<'float'> => alpha.mul(float(1).sub(polar.w))

/**
 * The same as `writeColor`, for an alpha that was faded already.
 * @example
 *
 * @internal
 */
export const encodeColor = (color: Node<'vec3'>, alpha: Node<'float'>): Node<'vec4'> =>
  vec4(mix(color, sRGBTransferEOTF(color) as unknown as Node<'vec3'>, surface.y), alpha)
