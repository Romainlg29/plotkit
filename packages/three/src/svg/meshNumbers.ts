import type { InstancedBufferGeometry } from 'three'

import { readRampColorAt } from '../materials/rampAtlas.js'
import type { PlotMesh } from '../nodes/PlotMesh.js'
import type { SvgColor, SvgDefinitions } from './svgText.js'

/** What a writer of a kind of mark needs beside its mesh. */
export interface SvgContext {
  readonly definitions: SvgDefinitions
  /** With more shapes than this, a mark is better a picture. */
  readonly maximumShapes: number
}

/** Writes what the shader of a material draws as SVG, from the same numbers. Null when only a picture can show it. */
export type SvgWriter = (mesh: PlotMesh, context: SvgContext) => string | null

/** @internal */
export const readFloats = ({ geometry }: PlotMesh, name: string): Float32Array => geometry.getAttribute(name).array as Float32Array

/** @internal */
export const countInstances = ({ geometry }: PlotMesh): number => (geometry as InstancedBufferGeometry).instanceCount

/**
 * Where a position lies in the plot, in pixels from its top left: what `projectPosition` does in a shader.
 *
 * @internal
 */
export const projectPoint = ({ projection, polar }: PlotMesh, x: number, y: number): [x: number, y: number] => {
  const [across, up] = [x * projection.x + projection.y, y * projection.z + projection.w]

  return polar.z > 0.5 ? [polar.x + Math.cos(across) * up, polar.y + Math.sin(across) * up] : [across, up]
}

/**
 * The colour of an instance or a corner, times the paint of the mesh.
 *
 * @internal
 */
export const readColor = ({ geometry, paint }: PlotMesh, index: number, factor: SvgColor = [1, 1, 1, 1]): SvgColor => {
  const colors = geometry.getAttribute('color').array as Uint8Array
  const read = (channel: number): number => (colors[index * 4 + channel]! / 255) * factor[channel]!

  return [read(0) * paint.x, read(1) * paint.y, read(2) * paint.z, read(3) * paint.w]
}

/**
 * The colour a ramp gives a value: `style.w` is its row and `valueRange` where it starts, as for symbols and arrows.
 *
 * @internal
 */
export const readRamped = ({ style, valueRange }: PlotMesh, value: number): SvgColor | undefined =>
  style.w < 0 ? undefined : readRampColorAt(style.w, (value - valueRange.x) * valueRange.y)

/**
 * Whether something around a point can show.
 *
 * @internal
 */
export const isInClip = ({ clip }: PlotMesh, x: number, y: number, reach: number): boolean =>
  x + reach >= clip.x && x - reach <= clip.z && y + reach >= clip.y && y - reach <= clip.w
