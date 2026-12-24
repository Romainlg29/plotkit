import type { AxisView, PointSeries, Scale } from '@plotkit/core'

import { createSpaceTest } from '../marks/boxTests.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import type { MarkHit } from './Mark3D.js'

/** An origin this many screens away from the view leaves 32-bit positions too few digits. */
const FURTHEST_ORIGIN = 1000

/** The points to write, by their numbers in the series. */
export interface PointRange {
  readonly from: number
  readonly to: number
}

const readMiddle = (view: AxisView): number => (view.startPosition + view.endPosition) / 2

/**
 * Knows which points of a series were written, and how: as offsets from an origin near the view, so that a date in milliseconds
 * keeps its digits in 32 bits.
 *
 * @internal
 */
export class PointPositions {
  readonly origin: [x: number, y: number, z: number] = [0, 0, 0]
  protected series: PointSeries | null = null
  protected scales: readonly Scale[] = []
  protected rewrites = -1
  protected endIndex = 0

  /** The points to write for this frame: all of them, those just appended, or null for none. */
  update(series: PointSeries, { x, y, z }: PlotFrame3D): PointRange | null {
    const views = [x, y, z] as const
    const isKnown =
      series === this.series && series.rewrites === this.rewrites && views.every((view, axis) => view.scale === this.scales[axis] && this.isNear(view, axis))
    const from = isKnown ? Math.max(this.endIndex, series.firstIndex) : series.firstIndex

    this.endIndex = series.endIndex
    if (isKnown) return from < series.endIndex ? { from, to: series.endIndex } : null

    this.series = series
    this.scales = views.map(view => view.scale)
    this.rewrites = series.rewrites
    for (const [axis, view] of views.entries()) this.origin[axis] = readMiddle(view)

    return { from, to: series.endIndex }
  }

  /** Writes the points in `range` to their slots, three numbers each. @hot */
  write(target: Float32Array, series: PointSeries, { from, to }: PointRange): void {
    const { x, y, z } = series
    const scaleX = this.scales[0]!
    const scaleY = this.scales[1]!
    const scaleZ = this.scales[2]!
    const originX = this.origin[0]
    const originY = this.origin[1]
    const originZ = this.origin[2]

    for (let index = from; index < to; index++) {
      const slot = series.getSlot(index)

      target[slot * 3] = scaleX.forward(x[slot]!) - originX
      target[slot * 3 + 1] = scaleY.forward(y[slot]!) - originY
      target[slot * 3 + 2] = scaleZ.forward(z[slot]!) - originZ
    }
  }

  protected isNear(view: AxisView, axis: number): boolean {
    return Math.abs(readMiddle(view) - this.origin[axis]!) <= Math.abs(view.endPosition - view.startPosition) * FURTHEST_ORIGIN
  }
}

/** The place of what was found so far, and how good it is. */
interface Candidate {
  slot: number
  distance: number
  depth: number
}

/** What to look through: the slots, or how many there are to look at all. */
interface Searched {
  readonly positions: Float32Array
  readonly slots: Uint32Array | number
  isLeftOut(slot: number): boolean
}

const place = new Float64Array(4)
/** The lowest and highest position along each axis. */
const walls = new Float64Array(6)
const found: Candidate = { slot: -1, distance: 0, depth: 0 }

/** Whether a point is between the walls of the plot: nothing is drawn outside. @hot */
const isBetweenWalls = (x: number, y: number, z: number, walls: Float64Array): boolean =>
  x >= walls[0]! && x <= walls[1]! && y >= walls[2]! && y <= walls[3]! && z >= walls[4]! && z <= walls[5]!

/**
 * Looks through the points written, or the `slots` given, for the one to pick at a place on screen: the nearest to the reader of those within
 * `touching` pixels, or else the closest within `reach`. Leaves it in `found`.
 * @hot
 */
const search = ({ positions, slots, isLeftOut }: Searched, elements: Float64Array, at: Float64Array): void => {
  const xPixels = at[0]!
  const yPixels = at[1]!
  const touching = at[2]!
  const reach = at[3]!
  const count = typeof slots === 'number' ? slots : slots.length
  let isTouched = false

  found.slot = -1
  found.distance = reach * reach
  found.depth = -Infinity
  for (let i = 0; i < count; i++) {
    const slot = typeof slots === 'number' ? i : slots[i]!
    const x = positions[slot * 3]!
    const y = positions[slot * 3 + 1]!
    const z = positions[slot * 3 + 2]!
    const weight = elements[3]! * x + elements[7]! * y + elements[11]! * z + elements[15]!
    const across = (elements[0]! * x + elements[4]! * y + elements[8]! * z + elements[12]!) / weight - xPixels
    const down = (elements[1]! * x + elements[5]! * y + elements[9]! * z + elements[13]!) / weight - yPixels
    const distance = across * across + down * down

    // A NaN compares false
    if (!(distance <= (isTouched ? touching * touching : found.distance))) continue

    const depth = (elements[2]! * x + elements[6]! * y + elements[10]! * z + elements[14]!) / weight

    if ((isTouched && depth <= found.depth) || !isBetweenWalls(x, y, z, walls) || isLeftOut(slot)) continue

    isTouched ||= distance <= touching * touching
    found.slot = slot
    found.distance = distance
    found.depth = depth
  }
}

const elements = new Float64Array(16)

/**
 * The point of a series at a place on screen, given what was written of it.
 *
 * @internal
 */
export const findPoint = (
  written: { series: PointSeries; positions: Float32Array; origin: readonly number[]; isLeftOut?: (index: number) => boolean },
  { x: xPixels, y: yPixels, touching }: { x: number; y: number; touching: number },
  frame: PlotFrame3D,
): MarkHit | null => {
  const { series, positions, origin } = written
  const { firstIndex } = series
  const readIndex = (slot: number): number => firstIndex + series.getSlot(slot - firstIndex)
  const views = [frame.x, frame.y, frame.z]
  const source = frame.space.matrix.elements

  // From positions straight to pixels: the box in between is only a scale and an offset
  elements.set(source)
  for (const [axis, view] of views.entries()) {
    const scale = 1 / (view.endPosition - view.startPosition)
    const offset = (origin[axis]! - view.startPosition) * scale

    walls[axis * 2] = Math.min(view.startPosition, view.endPosition) - origin[axis]!
    walls[axis * 2 + 1] = Math.max(view.startPosition, view.endPosition) - origin[axis]!

    for (let row = 0; row < 4; row++) {
      elements[axis * 4 + row] = source[axis * 4 + row]! * scale
      elements[12 + row] = elements[12 + row]! + source[axis * 4 + row]! * offset
    }
  }

  const reach = touching + REACH

  place.set([xPixels, yPixels, touching, reach])
  series.prepareIndex()
  const candidates = series.findCandidates(
    createSpaceTest(frame, { left: xPixels - reach, right: xPixels + reach, top: yPixels - reach, bottom: yPixels + reach }),
  )

  const slots = candidates?.map(index => series.getSlot(index)) ?? series.length

  search({ positions, slots, isLeftOut: slot => written.isLeftOut?.(readIndex(slot)) === true }, elements, place)
  if (found.slot < 0) return null

  const { slot, depth } = found

  return {
    x: series.x[slot]!,
    y: series.y[slot]!,
    z: series.z[slot]!,
    depth,
    index: readIndex(slot),
  }
}

/** How far from a point the pointer still picks it, in pixels. */
const REACH = 8
