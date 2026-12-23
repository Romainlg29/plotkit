import type { DataTexture } from 'three'
import { atan, clamp, floor, int, ivec2, length, mix, mod, positionGeometry, select, step, textureLoad, uniform, varying, vec2 } from 'three/tsl'
import type { Node, NodeMaterial } from 'three/webgpu'
import { Vector4 } from 'three'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea, writeColor } from '../nodes/plotNodes.js'
import { createPlotMaterial } from './createPlotMaterial.js'

/** A heatmap's own material: its textures differ, so it cannot be shared, but its compiled program is. */
export interface HeatmapMaterial {
  readonly material: NodeMaterial
  /** The number of columns and rows, the row at the bottom, and 1 to blend between cells. */
  readonly grid: Vector4
}

/**
 * One rectangle over the plot's area, whose fragments find their cell from their own position: it works the same in a polar
 * plot. `style` maps x and y positions to columns and rows (scale and offset of each), and `detail` holds the lowest value
 * and 1 over the range. A cell below -1e38 is empty.
 * @example
 *
 * @internal
 */
export const createHeatmapMaterial = (values: DataTexture, ramp: DataTexture): HeatmapMaterial => {
  const { projection, polar, clip, style, detail, paint } = meshUniforms
  const grid = uniform(new Vector4())
  const pixels = mix(clip.xy, clip.zw, positionGeometry.xy.mul(0.5).add(0.5))
  const point = varying(pixels)
  const fromCenter = point.sub(polar.xy)
  const turn = Math.PI * 2
  // The angle within one turn of the view's start, whichever way it turns
  const angle = atan(fromCenter.y, fromCenter.x).sub(projection.y)
  const turned = select(projection.x.greaterThan(0), mod(angle, turn), mod(angle.negate(), turn).negate())
  const straight = point.sub(projection.yw)
  const position = select(polar.z.greaterThan(0.5), vec2(turned, length(fromCenter).sub(projection.w)), straight).div(projection.xz)
  const cell = position.mul(style.xz).add(style.yw)
  const inside = step(0, cell.x).mul(step(cell.x, grid.x)).mul(step(0, cell.y)).mul(step(cell.y, grid.y))

  const readCell = (at: Node<'vec2'>): Node<'float'> => {
    const column = clamp(at.x, 0, grid.x.sub(1))
    const row = mod(clamp(at.y, 0, grid.y.sub(1)).add(grid.z), grid.y)

    return textureLoad(values, ivec2(int(column), int(row))).r
  }

  const corner = floor(cell.sub(0.5))
  const fraction = cell.sub(0.5).sub(corner)
  const nearest = readCell(floor(cell))
  const smooth = mix(
    mix(readCell(corner), readCell(corner.add(vec2(1, 0))), fraction.x),
    mix(readCell(corner.add(vec2(0, 1))), readCell(corner.add(vec2(1, 1))), fraction.x),
    fraction.y,
  )
  const isFilled = step(-1e38, nearest)
  // Next to an empty cell there is nothing to blend with
  const value = select(grid.w.greaterThan(0.5).and(smooth.greaterThan(-1e30)), smooth, nearest)
  const level = clamp(value.sub(detail.x).mul(detail.y), 0, 1)
  const color = textureLoad(ramp, ivec2(int(level.mul(255).add(0.5)), int(0)))

  return {
    material: createPlotMaterial('heatmap', pixels, writeColor(color.rgb, color.a.mul(paint.a).mul(isFilled).mul(inside).mul(clipToArea(point)))),
    grid: grid.value,
  }
}
