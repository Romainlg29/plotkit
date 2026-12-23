import { mix, positionGeometry, select, varying } from 'three/tsl'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial, shareMaterial } from './createPlotMaterial.js'
import { readRampColor } from './rampAtlas.js'

/**
 * A rectangle filled with a ramp. `style`: its left, top, right and bottom, in pixels. `detail`: the row of the ramp, and 1 for one
 * that goes up and not to the right.
 */
export const readRampMaterial = shareMaterial(() => {
  const { style, detail, paint } = meshUniforms
  const corner = positionGeometry.xy.mul(0.5).add(0.5)
  const pixels = mix(style.xy, style.zw, corner)
  const level = varying(select(detail.y.greaterThan(0.5), corner.y.oneMinus(), corner.x))
  const color = readRampColor(detail.x, level)

  return createPlotMaterial('ramp', pixels, writeColor(color.rgb, color.a.mul(paint.a).mul(clipToArea(varying(pixels)))))
})
