import type { Texture } from 'three'
import { attribute, cos, mix, positionGeometry, sin, texture, varying, vec2 } from 'three/tsl'
import type { NodeMaterial } from 'three/webgpu'

import { writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial } from './createPlotMaterial.js'

/**
 * Glyphs from an atlas: `anchor` in pixels, `box` (left, top, right, bottom) around it, `glyph` in the atlas, `angle` in radians.
 * @example
 *
 * @internal
 */
export const createTextMaterial = (atlas: Texture): NodeMaterial => {
  const anchor = attribute<'vec2'>('anchor', 'vec2')
  const box = attribute<'vec4'>('box', 'vec4')
  const glyph = attribute<'vec4'>('glyph', 'vec4')
  const angle = attribute<'float'>('angle', 'float')
  const corner = positionGeometry.xy.mul(0.5).add(0.5)
  const offset = mix(box.xy, box.zw, corner)
  const turned = vec2(offset.x.mul(cos(angle)).sub(offset.y.mul(sin(angle))), offset.x.mul(sin(angle)).add(offset.y.mul(cos(angle))))
  const color = varying(attribute<'vec4'>('color', 'vec4'))
  const coverage = texture(atlas, varying(mix(glyph.xy, glyph.zw, corner))).r

  return createPlotMaterial('text', anchor.add(turned), writeColor(color.rgb, color.a.mul(coverage)))
}
