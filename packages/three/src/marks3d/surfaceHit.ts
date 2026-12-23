import type { Direction, Domain, GridData } from '@plotkit/core'

import type { PlotFrame3D } from '../PlotFrame.js'
import type { MarkHit } from './Mark3D.js'

/** A grid of heights and where it lies. */
export interface PlacedGrid {
  readonly data: GridData
  readonly xRange: Domain
  readonly yRange: Domain
  readonly flatAt: number | undefined
}

interface Ray {
  readonly near: Direction
  readonly far: Direction
}

/** A sight line crosses at most this many cells one by one; past it, it takes larger steps. */
const MOST_STEPS = 2048
const REFINEMENTS = 12

const mix = (from: number, to: number, fraction: number): number => from + (to - from) * fraction

/**
 * The part of a ray, from 0 to 1, that is inside a box; null when it misses.
 * @example
 *
 * @internal
 */
export const clipRay = ({ near, far }: Ray, low: Direction, high: Direction): readonly [from: number, to: number] | null => {
  let [from, to] = [0, 1]

  for (let axis = 0; axis < 3; axis++) {
    const start = near[axis]!
    const span = far[axis]! - start

    if (Math.abs(span) < 1e-12) {
      if (start < low[axis]! || start > high[axis]!) return null

      continue
    }

    const first = (low[axis]! - start) / span
    const second = (high[axis]! - start) / span

    from = Math.max(from, Math.min(first, second))
    to = Math.min(to, Math.max(first, second))
  }

  return from <= to ? [from, to] : null
}

/** The height between four cells; NaN next to an empty one. */
const readHeight = (data: GridData, column: number, row: number): number => {
  const left = Math.min(Math.max(0, Math.floor(column)), Math.max(0, data.columns - 2))
  const bottom = Math.min(Math.max(0, Math.floor(row)), Math.max(0, data.rows - 2))
  const across = column - left
  const up = row - bottom

  return mix(
    mix(data.getValue(left, bottom), data.getValue(left + 1, bottom), across),
    mix(data.getValue(left, bottom + 1), data.getValue(left + 1, bottom + 1), across),
    up,
  )
}

/**
 * Where a line of sight first meets a surface: it is followed cell by cell until it changes sides, then halved down to the place.
 *
 * @internal
 */
export const findSurfaceHit = ({ data, xRange, yRange, flatAt }: PlacedGrid, ray: Ray, { x, y, z, space }: PlotFrame3D): MarkHit | null => {
  const inside = clipRay(ray, [0, 0, 0], [1, 1, 1])

  if (inside === null) return null

  const locate = (fraction: number) => {
    const [across, away, up] = [0, 1, 2].map(axis => mix(ray.near[axis]!, ray.far[axis]!, fraction)) as [number, number, number]
    const column = ((x.fromFraction(across) - xRange[0]) / (xRange[1] - xRange[0])) * (data.columns - 1)
    const row = ((y.fromFraction(away) - yRange[0]) / (yRange[1] - yRange[0])) * (data.rows - 1)
    const isOnGrid = column >= -1e-6 && column <= data.columns - 1 + 1e-6 && row >= -1e-6 && row <= data.rows - 1 + 1e-6
    const height = isOnGrid ? readHeight(data, column, row) : Number.NaN
    const surface = z.toFraction(flatAt === undefined || Number.isNaN(height) ? height : flatAt)

    return { across, away, column, row, surface, above: up - surface }
  }
  const steps = Math.min(MOST_STEPS, Math.max(2, data.columns + data.rows))
  let [from, to] = inside
  let previous = locate(from).above
  let isFound = false

  for (let i = 1; i <= steps && !isFound; i++) {
    const next = mix(inside[0], inside[1], i / steps)
    const { above } = locate(next)

    // A NaN, off the grid or in a hole, is on neither side
    isFound = previous * above <= 0
    if (isFound) to = next
    else {
      from = next
      previous = above
    }
  }

  if (!isFound) return null

  for (let i = 0; i < REFINEMENTS; i++) {
    const middle = (from + to) / 2

    if (previous * locate(middle).above <= 0) to = middle
    else from = middle
  }

  const { across, away, column, row, surface } = locate(to)

  return {
    x: x.fromFraction(across),
    y: y.fromFraction(away),
    z: flatAt === undefined ? z.fromFraction(surface) : flatAt,
    index: Math.round(row) * data.columns + Math.round(column),
    depth: space.project(across, away, surface)[2],
  }
}
