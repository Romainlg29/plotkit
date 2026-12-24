import type { Direction } from '@plotkit/core'

import type { SpaceProjection } from '../SpaceProjection.js'
import { clipRay } from './surfaceHit.js'

/** Where a box starts and ends along x, y and z, as fractions of the views. */
export type FractionBox = readonly [low: Direction, high: Direction]

/** What a press takes hold of: one side of the box, or all of it by the face pressed. */
export interface BoxPart {
  readonly kind: 'side' | 'face'
  /** The axis the side moves along, or the one across the face, along which the box stays. */
  readonly axis: 0 | 1 | 2
  /** 0 for the lowest side, 1 for the highest. */
  readonly end: 0 | 1
  /** The place in the box of the plot that was pressed. */
  readonly at: Direction
}

const AXES = [0, 1, 2] as const
const ENDS = [0, 1] as const
/** An axis that is shorter than this on screen points at the reader: there is no telling how far along it the pointer goes. */
const SHORTEST_AXIS_PIXELS = 24
/** The thinnest a box gets, as a fraction of the view. */
const THINNEST = 0.005

const replace = (place: Direction, axis: number, value: number): Direction => place.map((other, i) => (i === axis ? value : other)) as unknown as Direction

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))

const dot = (first: Direction, second: Direction): number => first[0] * second[0] + first[1] * second[1] + first[2] * second[2]

/**
 * The middle of each of the six sides: a handle.
 * @example
 *
 * @internal
 */
export const listHandles = (box: FractionBox): BoxPart[] => {
  const middle = AXES.map(axis => (box[0][axis] + box[1][axis]) / 2) as unknown as Direction

  return AXES.flatMap(axis => ENDS.map(end => ({ kind: 'side', axis, end, at: replace(middle, axis, box[end][axis]) }) as const))
}

/**
 * Whether the side of a handle faces the reader.
 * @example
 *
 * @internal
 */
export const isInFront = ({ axis, end }: BoxPart, { toward }: SpaceProjection): boolean => toward[axis] >= 0 === (end === 1)

const isSeenAlong = (space: SpaceProjection, axis: number): boolean => {
  const [startX, startY] = space.project(...replace([0.5, 0.5, 0.5], axis, 0))
  const [endX, endY] = space.project(...replace([0.5, 0.5, 0.5], axis, 1))

  return Math.hypot(endX - startX, endY - startY) >= SHORTEST_AXIS_PIXELS
}

/**
 * What of a box is at a point in pixels: the closest handle within `reach`, or the face in front, or nothing.
 *
 * @internal
 */
export const findBoxPart = (box: FractionBox, space: SpaceProjection, { x, y, reach }: { x: number; y: number; reach: number }): BoxPart | null => {
  let closest: BoxPart | null = null
  let shortest = reach

  for (const handle of listHandles(box)) {
    const [xPixels, yPixels] = space.project(...handle.at)
    const distance = Math.hypot(xPixels - x, yPixels - y)

    // Those behind are seen through a face, which is more often what is meant
    if (distance > (isInFront(handle, space) ? shortest : Math.min(shortest, reach / 2)) || !isSeenAlong(space, handle.axis)) continue

    closest = handle
    shortest = distance
  }

  if (closest !== null) return closest

  const ray = space.castRay(x, y)
  const crossing = clipRay(ray, ...box)

  if (crossing === null) return null

  const at = AXES.map(axis => ray.near[axis] + (ray.far[axis] - ray.near[axis]) * crossing[0]) as unknown as Direction
  const faces = AXES.flatMap(axis => ENDS.map(end => ({ kind: 'face', axis, end, at, away: Math.abs(at[axis] - box[end][axis]) }) as const))

  return faces.reduce((nearest, face) => (face.away < nearest.away ? face : nearest))
}

/** How far along an axis from a place the line of sight passes it closest, as a fraction of the view; NaN when it is seen from its end. */
const measureAlong = (space: SpaceProjection, { axis, at }: BoxPart, [x, y]: readonly [x: number, y: number]): number => {
  const { near, far } = space.castRay(x, y)
  const { proportions } = space
  const sight = AXES.map(i => (far[i] - near[i]) * proportions[i]) as unknown as Direction
  const apart = AXES.map(i => (near[i] - at[i]) * proportions[i]) as unknown as Direction
  const length = dot(sight, sight)
  const along = sight[axis]

  return (length * apart[axis] - along * dot(sight, apart)) / (length - along * along) / proportions[axis]
}

/** Where the line of sight meets the plane of the face pressed. */
const findOnPlane = (space: SpaceProjection, { axis, at }: BoxPart, [x, y]: readonly [x: number, y: number]): Direction => {
  const { near, far } = space.castRay(x, y)
  const fraction = (at[axis] - near[axis]) / (far[axis] - near[axis])

  return AXES.map(i => near[i] + (far[i] - near[i]) * fraction) as unknown as Direction
}

/**
 * The box after its part was dragged from one point to another, in pixels: it stays in the plot, and a face keeps its size.
 *
 * @internal
 */
export const dragBox = (
  box: FractionBox,
  part: BoxPart,
  { space, from, to }: { space: SpaceProjection; from: readonly [x: number, y: number]; to: readonly [x: number, y: number] },
): FractionBox => {
  const [low, high] = box
  const { kind, axis, end } = part

  if (kind === 'side') {
    const moved = measureAlong(space, part, to) - measureAlong(space, part, from)

    if (!Number.isFinite(moved)) return box

    return end === 0
      ? [replace(low, axis, clamp(low[axis] + moved, 0, Math.max(0, high[axis] - THINNEST))), high]
      : [low, replace(high, axis, clamp(high[axis] + moved, Math.min(1, low[axis] + THINNEST), 1))]
  }

  const [start, stop] = [findOnPlane(space, part, from), findOnPlane(space, part, to)]
  const moves = AXES.map(i => {
    const move = i === axis ? 0 : stop[i] - start[i]

    return Number.isFinite(move) ? clamp(move, -low[i], 1 - high[i]) : 0
  })

  return [low.map((value, i) => value + moves[i]!) as unknown as Direction, high.map((value, i) => value + moves[i]!) as unknown as Direction]
}
