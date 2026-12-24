import type { ColorRamp, Domain } from '@plotkit/core'

import { readRampRow } from '../materials/rampAtlas.js'
import type { PlotMesh } from '../nodes/PlotMesh.js'
import type { ColorReader } from '../PlotFrame.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from './markColors.js'
import type { SampleColors } from './pointColors.js'

/** Which part of an arrow is on its point. */
export type ArrowPivot = 'tail' | 'middle' | 'tip'

/** How the arrows of a `VectorMark` or a `Vector3DMark` look. */
export interface ArrowOptions {
  /** How long the longest arrow is, in pixels. Default: about as far as from one to the next. */
  length?: number
  /** The magnitude of an arrow drawn `length` pixels long; stronger ones are not longer. Default: the largest. */
  fullMagnitude?: number
  /** `'equal'` draws every arrow as long, for a field whose strength a `ramp` shows. Default: `'magnitude'`. */
  lengths?: 'magnitude' | 'equal'
  /** Which part of each arrow is on its point. Default: `'tail'`. */
  pivot?: ArrowPivot
  /** How wide a shaft is, in pixels. Default: 1.5, or 2 in space. */
  width?: number
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** A colour per arrow, in place of `fill`. */
  fills?: SampleColors
  /** Colours each arrow by its magnitude. */
  ramp?: ColorRamp
  /** The magnitudes of the ramp's first and last colours. Default: 0 and the largest. */
  valueRange?: Domain
  /** Default: 1. */
  opacity?: number
}

/**
 * Which part of an arrow is before its point.
 *
 * @internal
 */
export const ARROW_PIVOTS: Readonly<Record<ArrowPivot, number>> = { tail: 0, middle: 0.5, tip: 1 }

const isRamped = ({ ramp, fills }: ArrowOptions): boolean => ramp !== undefined && fills === undefined

/**
 * The magnitude drawn at full length; null when every arrow is as long.
 *
 * @internal
 */
export const readFullMagnitude = ({ lengths, fullMagnitude }: ArrowOptions, largest: number): number | null =>
  lengths === 'equal' ? null : (fullMagnitude ?? largest) || 1

/** @internal */
export const readArrowColorScale = (options: ArrowOptions, largest: number): MarkColorScale | null =>
  isRamped(options) ? { ramp: options.ramp!, range: options.valueRange ?? [0, largest || 1] } : null

/** @internal */
export const readArrowSwatch = (options: ArrowOptions): MarkSwatch => ({
  shape: 'line',
  color: isRamped(options) ? createRampSwatch(options.ramp!) : options.fill,
})

/**
 * Tells the shader of arrows what their lengths and colours stand for. `length` and `width` are in the units of its positions.
 *
 * @internal
 */
export const applyArrowStyle = (
  mesh: PlotMesh,
  options: ArrowOptions,
  { length, width, largest, ink, readColor }: { length: number; width: number; largest: number; ink: string; readColor: ColorReader },
): void => {
  const { fill = ink, fills, opacity = 1, pivot = 'tail' } = options
  const colorScale = readArrowColorScale(options, largest)
  const [low, high] = colorScale?.range ?? [0, 1]
  const [red, green, blue, alpha] = colorScale === null && fills === undefined ? readColor(fill) : ([1, 1, 1, 1] as const)
  const fullMagnitude = readFullMagnitude(options, largest)

  mesh.paint.set(red, green, blue, alpha * opacity)
  mesh.style.set(length, width, ARROW_PIVOTS[pivot], colorScale === null ? -1 : readRampRow(colorScale.ramp))
  mesh.detail.set(1 / (fullMagnitude ?? 1), fullMagnitude === null ? 1 : 0, 0, 0)
  mesh.valueRange.set(low, 1 / (high - low || 1), 0, 0)
}
