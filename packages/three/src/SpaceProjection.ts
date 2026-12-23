import type { Direction, OrbitView } from '@plotkit/core'
import { Matrix4, Vector4 } from 'three'

/** What a 3D plot is laid out with. */
export interface SpaceProjectionOptions {
  /** The area to fill, in pixels from the plot's top left. */
  readonly area: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }
  readonly orbit: OrbitView
  /** How long the plot's box is along each axis, next to the others. */
  readonly proportions: Direction
  /** How much larger near things look: 0 for none. */
  readonly perspective: number
}

/** Part of the box's diagonal that is seen as height: its corners only stand on end when it is seen from an odd angle. */
const SEEN_HEIGHT = 0.85
/** Depths end short of the clip planes, which leaves room in front for texts. */
const DEPTH_RANGE = 0.95

const point = /* @__PURE__ */ new Vector4()

/** Where a point of the box shows: pixels from the plot's top left, and its depth, larger when nearer. */
export type SpacePoint = readonly [x: number, y: number, depth: number]

/**
 * How the box of a 3D plot shows on screen. A place in the box goes from 0 to 1 along each axis, which is what a view's
 * `toFraction` gives. Marks get it as `frame.space`.
 *
 * @example
 * ```ts
 * import type { PlotFrame3D } from '@plotkit/three'
 * const findTop = ({ x, y, z, space }: PlotFrame3D) => space.project(x.toFraction(3), y.toFraction(2), z.toFraction(8))
 * ```
 */
export class SpaceProjection {
  /** From a place in the box to pixels and depth, times the fourth number, which a perspective divides by. */
  readonly matrix = new Matrix4()
  readonly inverse = new Matrix4()
  readonly right: Direction
  readonly up: Direction
  /** The direction towards the reader. */
  readonly toward: Direction
  readonly proportions: Direction
  /** How many pixels a unit of `proportions` is long in the middle of the box, seen from its side. */
  readonly scale: number

  constructor({ area, orbit, proportions, perspective }: SpaceProjectionOptions) {
    const { right, up, toward } = orbit.directions
    const [width, height] = [area.right - area.left, area.bottom - area.top]
    const [across, away, tall] = proportions
    const floor = Math.sqrt(across * across + away * away)
    const diagonal = Math.sqrt(floor * floor + tall * tall)
    const side = Math.min(width, height)

    this.right = right
    this.up = up
    this.toward = toward
    this.proportions = proportions
    this.scale = (Math.min(width / floor, height / (diagonal * SEEN_HEIGHT)) / (1 + perspective / 2)) * orbit.zoom
    this.place({
      centerX: (area.left + area.right) / 2 + orbit.panX * side,
      centerY: (area.top + area.bottom) / 2 - orbit.panY * side,
      radius: diagonal / 2,
      perspective,
    })
    this.inverse.copy(this.matrix).invert()
  }

  /** Where a place in the box shows. */
  project(x: number, y: number, z: number): SpacePoint {
    point.set(x, y, z, 1).applyMatrix4(this.matrix)

    return [point.x / point.w, point.y / point.w, point.z / point.w]
  }

  /** The line of sight through a point in pixels: its place in the box at the nearest depth, and at the furthest. */
  castRay(xPixels: number, yPixels: number): { readonly near: Direction; readonly far: Direction } {
    return { near: this.unproject(xPixels, yPixels, 1), far: this.unproject(xPixels, yPixels, -1) }
  }

  protected unproject(xPixels: number, yPixels: number, depth: number): Direction {
    point.set(xPixels, yPixels, depth, 1).applyMatrix4(this.inverse)

    return [point.x / point.w, point.y / point.w, point.z / point.w]
  }

  /** The reader stands still: zooming and panning move the picture, so nothing ever comes too close to draw. */
  protected place({ centerX, centerY, radius, perspective }: { centerX: number; centerY: number; radius: number; perspective: number }): void {
    const { scale, proportions, right, up, toward } = this
    const elements: number[] = []
    let [x, y, depth, weight] = [centerX, centerY, -perspective, 1]

    for (let axis = 0; axis < 3; axis++) {
      const length = proportions[axis]!
      const nearer = (toward[axis]! * length) / radius
      const shrink = -perspective * nearer
      const column = [scale * right[axis]! * length + centerX * shrink, centerY * shrink - scale * up[axis]! * length, nearer, shrink] as const

      elements.push(column[0], column[1], column[2] * DEPTH_RANGE, column[3])
      // The middle of the box is where its places are 0.5
      x -= column[0] / 2
      y -= column[1] / 2
      depth -= column[2] / 2
      weight -= column[3] / 2
    }

    this.matrix.fromArray([...elements, x, y, depth * DEPTH_RANGE, weight])
  }
}
