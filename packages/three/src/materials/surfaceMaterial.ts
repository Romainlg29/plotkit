import { type DataTexture, Vector4 } from 'three'
import {
  clamp,
  dot,
  float,
  fract,
  fwidth,
  instanceIndex,
  int,
  ivec2,
  log,
  max,
  min,
  mix,
  mod,
  normalize,
  positionGeometry,
  select,
  step,
  textureLoad,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { Node, NodeMaterial } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea } from '../nodes/plotNodes.js'
import { isInBox, meshUniforms3D, placeInBox, projectBox } from '../nodes/spaceNodes.js'
import { createSpaceMaterial, shadeFace, type SpaceShading } from './createSpaceMaterial.js'

/** Below this a cell of a `GridData` is empty. */
const EMPTY_BELOW = -1e38

/** What a surface's shader reads beside its mesh: its textures differ, so its material is its own, but its compiled program is not. */
interface SurfaceUniforms {
  /** Columns, rows, how many cells a drawn one spans, and the row stored where the plot's first one goes. */
  readonly grid: Vector4
  /** 1 to colour by value, 1 for a logarithmic height, 1 to lie flat, and at which place in the box. */
  readonly look: Vector4
  /** 0 for no lines, 1 along cells, 2 along heights; the cells or heights between two, along x and y; and half their width. */
  readonly lines: Vector4
  /** Red, green, blue, alpha, in sRGB. */
  readonly lineColor: Vector4
  /** The proportions of the box, and how many rows were appended since a line or a drawn row last started at the first one. */
  readonly shape: Vector4
}

/**
 *
 */
export interface SurfaceMaterial {
  readonly solid: NodeMaterial
  readonly clear: NodeMaterial
  readonly uniforms: SurfaceUniforms
}

type FloatNode = Node<'float'>

/** The grid of points: where each is, its height, and which way the surface faces there. */
const createSurfacePoints = (
  heights: DataTexture,
  colors: DataTexture,
  { grid, look, shape }: { grid: Node<'vec4'>; look: Node<'vec4'>; shape: Node<'vec4'> },
) => {
  const stride = grid.z
  const readCell = (values: DataTexture, column: FloatNode, row: FloatNode): FloatNode =>
    textureLoad(values, ivec2(int(column.add(0.5)), int(mod(row.add(grid.w), grid.y).add(0.5)))).r
  const toPosition = (value: FloatNode): FloatNode => select(look.y.greaterThan(0.5), log(max(value, 1e-30)).div(Math.LN10), value)

  const column = min(positionGeometry.x.mul(stride), grid.x.sub(1))
  // Drawn rows keep to the same rows of data as those scroll by, or a coarse surface would shimmer
  const row = clamp(float(instanceIndex).add(positionGeometry.y).mul(stride).sub(mod(shape.w, stride)), 0, grid.y.sub(1))
  const value = readCell(heights, column, row)
  const isFilled = step(EMPTY_BELOW, value)
  const height = select(isFilled.greaterThan(0.5), toPosition(value), 0)

  const readSlope = (direction: Node<'vec2'>, last: FloatNode, at: FloatNode): FloatNode => {
    const [before, after] = [max(at.sub(stride), 0), min(at.add(stride), last)]
    const readAt = (place: FloatNode): FloatNode => {
      const moved = place.sub(at)
      const neighbour = readCell(heights, column.add(direction.x.mul(moved)), row.add(direction.y.mul(moved)))

      return select(neighbour.greaterThan(EMPTY_BELOW), toPosition(neighbour), height)
    }

    return readAt(after)
      .sub(readAt(before))
      .div(max(after.sub(before), 1))
  }

  const { boxScale } = meshUniforms3D
  const slopes = vec2(readSlope(vec2(1, 0), grid.x.sub(1), column), readSlope(vec2(0, 1), grid.y.sub(1), row))
    .mul(boxScale.z.mul(shape.z))
    .div(boxScale.xy.mul(shape.xy))
  const isFlat = look.z.greaterThan(0.5)
  const box = placeInBox(vec3(column, row, height))

  return {
    cell: varying(vec2(column, row)),
    height: varying(height),
    value: varying(readCell(colors, column, row)),
    isFilled: varying(isFilled),
    place: vec3(box.xy, select(isFlat, look.w, box.z)),
    normal: varying(select(isFlat, vec3(0, 0, 1), vec3(slopes.negate(), 1))),
  }
}

/** How much of a pixel a line covers that comes back every `spacing`, and none where the lines would run together. */
const coverLines = (place: FloatNode, spacing: FloatNode, halfWidth: FloatNode): FloatNode => {
  const turns = place.div(spacing)
  const perPixel = max(fwidth(turns), 1e-6)
  const distance = fract(turns.sub(0.5)).sub(0.5).abs().div(perPixel)

  return clamp(halfWidth.sub(distance).add(0.5), 0, 1).mul(clamp(float(1.5).sub(perPixel.mul(3)), 0, 1))
}

/**
 * A grid of heights as a surface. The mesh is one row of cells, drawn once per row; heights come from a texture, so new data is a
 * texture and nothing else. `detail`: the lowest coloured value, 1 over their range, and how strong the shading is.
 * @example
 *
 * @internal
 */
export const createSurfaceMaterial = (heights: DataTexture, colors: DataTexture, ramp: DataTexture): SurfaceMaterial => {
  const { paint, detail } = meshUniforms
  const nodes = {
    grid: uniform(new Vector4()),
    look: uniform(new Vector4()),
    lines: uniform(new Vector4()),
    lineColor: uniform(new Vector4()),
    shape: uniform(new Vector4()),
  }
  const { look, lines, lineColor, shape } = nodes
  const { cell, height, value, isFilled, place, normal } = createSurfacePoints(heights, colors, nodes)
  const projected = projectBox(place)
  const shown = varying(projected)

  const level = clamp(value.sub(detail.x).mul(detail.y), 0, 1)
  const ramped = textureLoad(ramp, ivec2(int(level.mul(255).add(0.5)), int(0)))
  const color = select(look.x.greaterThan(0.5), ramped, vec4(1, 1, 1, 1)).mul(paint)
  const facing = dot(normalize(normal), meshUniforms3D.light.xyz)
  // Seen from below, it is lit from there
  const lit = color.rgb.mul(shadeFace(facing.abs(), detail.z))
  const alongCells = max(coverLines(cell.x, lines.y, lines.w), coverLines(cell.y.add(shape.w), lines.z, lines.w))
  const alongHeights = coverLines(height, lines.y, lines.w)
  const line = select(lines.x.greaterThan(1.5), alongHeights, alongCells).mul(step(0.5, lines.x)).mul(lineColor.a)

  const shading: SpaceShading = {
    projected,
    color: mix(lit, lineColor.rgb, line),
    alpha: color.a
      .mul(step(0.999, isFilled))
      .mul(isInBox(varying(place)))
      .mul(clipToArea(shown.xy.div(shown.w))),
  }
  const clear = createSpaceMaterial('surface', shading, false)

  // Its near side hides its far side, whichever is drawn first
  clear.depthWrite = true

  return {
    solid: createSpaceMaterial('surface', shading, true),
    clear,
    uniforms: { grid: nodes.grid.value, look: look.value, lines: lines.value, lineColor: lineColor.value, shape: shape.value },
  }
}
