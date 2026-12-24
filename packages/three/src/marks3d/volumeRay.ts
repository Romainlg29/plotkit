import type { Direction, Domain, VolumeData } from '@plotkit/core'

import type { PlotFrame3D } from '../PlotFrame.js'
import type { MarkHit } from './Mark3D.js'
import { clipRay } from './surfaceHit.js'

/** A volume and where it lies: the values of its first and last column, row and layer. */
export interface PlacedVolume {
  readonly data: VolumeData
  readonly xRange: Domain
  readonly yRange: Domain
  readonly zRange: Domain
}

/** Options that place a volume. */
export interface VolumePlacement {
  /** The x of the first column and of the last. Default: a unit apart, from 0. */
  xRange?: Domain
  /** The y of the first row and of the last. Default: a unit apart, from 0. */
  yRange?: Domain
  /** The z of the bottom layer and of the top one. Default: a unit apart, from 0. */
  zRange?: Domain
}

const MOST_STEPS = 1024

/** @internal */
export const placeVolume = (data: VolumeData, { xRange, yRange, zRange }: VolumePlacement): PlacedVolume => ({
  data,
  xRange: xRange ?? [0, data.columns - 1],
  yRange: yRange ?? [0, data.rows - 1],
  zRange: zRange ?? [0, data.layers - 1],
})

/**
 * Where a volume lies in the box of the plot, from 0 to 1 along each axis: its first places, and how far its last ones are.
 *
 * @internal
 */
export const measureVolume = ({ xRange, yRange, zRange }: PlacedVolume, { x, y, z }: PlotFrame3D): { readonly start: Direction; readonly span: Direction } => {
  const start: Direction = [x.toFraction(xRange[0]), y.toFraction(yRange[0]), z.toFraction(zRange[0])]

  return { start, span: [x.toFraction(xRange[1]) - start[0], y.toFraction(yRange[1]) - start[1], z.toFraction(zRange[1]) - start[2]] }
}

/** The values of a volume along a line of sight, from the reader on. */
export interface VolumeRay {
  /** From 0 to `steps`. */
  readonly steps: number
  /** How long a step is, next to the proportions of the box. */
  readonly stepLength: number
  /** NaN in a hole. */
  read(step: number): number
  /** What a hit there says. */
  createHit(step: number): MarkHit
}

/**
 * The part of a line of sight inside a volume and the plot's box; null when it misses them.
 *
 * @internal
 */
export const castVolumeRay = (volume: PlacedVolume, frame: PlotFrame3D, [xPixels, yPixels]: readonly [number, number]): VolumeRay | null => {
  const { data } = volume
  const { space } = frame
  const { start, span } = measureVolume(volume, frame)
  const ray = space.castRay(xPixels, yPixels)
  const ends = [0, 1, 2].map(axis => [start[axis]!, start[axis]! + span[axis]!] as const)
  const low = ends.map(pair => Math.max(0, Math.min(...pair))) as unknown as Direction
  const high = ends.map(pair => Math.min(1, Math.max(...pair))) as unknown as Direction
  const inside = clipRay(ray, low, high)

  if (inside === null) return null

  const steps = Math.min(MOST_STEPS, 2 * Math.max(data.columns, data.rows, data.layers))
  const locate = (step: number): Direction => {
    const fraction = inside[0] + ((inside[1] - inside[0]) * step) / steps

    return [0, 1, 2].map(axis => ray.near[axis]! + (ray.far[axis]! - ray.near[axis]!) * fraction) as unknown as Direction
  }
  const counts = [data.columns, data.rows, data.layers]
  const findCell = (place: Direction): Direction =>
    counts.map((count, axis) => Math.min(count - 1, Math.max(0, ((place[axis]! - start[axis]!) / span[axis]!) * (count - 1)))) as unknown as Direction
  const [first, last] = [locate(0), locate(steps)]

  return {
    steps,
    stepLength: Math.hypot(...space.proportions.map((length, axis) => (last[axis]! - first[axis]!) * length)) / steps,
    read: step => data.getValue(...findCell(locate(step))),
    createHit: step => {
      const place = locate(step)
      const [column, row, layer] = findCell(place).map(cell => Math.round(cell)) as [number, number, number]

      return {
        x: frame.x.fromFraction(place[0]),
        y: frame.y.fromFraction(place[1]),
        z: frame.z.fromFraction(place[2]),
        index: (layer * data.rows + row) * data.columns + column,
        depth: space.project(...place)[2],
      }
    },
  }
}
