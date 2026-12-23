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
  protected readonly corners: readonly number[]

  /** x and y of each corner, in pixels from the plot's top left. */
  constructor(corners: readonly number[]) {
    this.corners = corners
    const across = corners.filter((_place, i) => i % 2 === 0)
    const down = corners.filter((_place, i) => i % 2 === 1)

    this.left = Math.min(...across)
    this.right = Math.max(...across)
    this.top = Math.min(...down)
    this.bottom = Math.max(...down)
  }

  /** Counts the edges to the right of the point: an odd number is inside. @hot */
  contains(x: number, y: number): boolean {
    // A NaN is nowhere
    if (!(x >= this.left && x <= this.right && y >= this.top && y <= this.bottom)) return false

    const { corners } = this
    let isInside = false

    for (let to = 0; to < corners.length; to += 2) {
      const from = to === 0 ? corners.length - 2 : to - 2
      const toY = corners[to + 1]!
      const fromY = corners[from + 1]!

      if (toY > y === fromY > y) continue

      if (x < corners[to]! + ((y - toY) / (fromY - toY)) * (corners[from]! - corners[to]!)) isInside = !isInside
    }

    return isInside
  }
}
