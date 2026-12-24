import { PolygonShape } from '@plotkit/core'

/**
 * An outline on the screen, whose inside is selected: the `findInside` of a mark of your own is given one.
 *
 * @example
 * ```ts
 * import { PixelOutline } from '@plotkit/three'
 * const outline = new PixelOutline([0, 0, 100, 0, 100, 50])
 * console.log(outline.contains(80, 20)) // true
 * ```
 */
export class PixelOutline {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
  protected readonly shape: PolygonShape

  /** x and y of each corner, in pixels from the plot's top left. */
  constructor(corners: readonly number[]) {
    this.shape = new PolygonShape({ corners: Array.from({ length: corners.length / 2 }, (_value, i) => [corners[i * 2]!, corners[i * 2 + 1]!]) })
    const { x, y } = this.shape.bounds

    ;[this.left, this.right] = x
    ;[this.top, this.bottom] = y
  }

  /** @hot */
  contains(x: number, y: number): boolean {
    // A NaN is nowhere
    if (!(x >= this.left && x <= this.right && y >= this.top && y <= this.bottom)) return false

    return this.shape.contains(x, y, 0)
  }
}
