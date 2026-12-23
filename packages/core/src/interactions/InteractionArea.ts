import type { AxisView } from '../AxisView.js'
import type { Domain } from '../scale.js'

/** Which axes an interaction moves. */
export type InteractionAxes = 'both' | 'x' | 'y'

/** A range of each axis, as a selection being dragged. Null for the whole of it. */
export interface AxisSelection {
  readonly x: Domain | null
  readonly y: Domain | null
}

/** What an `InteractionArea` is made of. */
export interface InteractionAreaOptions {
  x: AxisView
  y: AxisView
  /** Where data is drawn on the element, in CSS pixels from its top left. */
  left: number
  top: number
  right: number
  bottom: number
  /** A polar plot turns x around its centre: only y zooms, from the centre, and nothing pans. Default: false. */
  polar?: boolean
  /** Shows a selection while it is dragged, and takes it away with null. */
  showSelection?: (selection: AxisSelection | null, fill?: string) => void
}

/**
 * Whether an interaction on some axes moves one of them.
 *
 * @internal
 */
export const moves = (axes: InteractionAxes | 'none', axis: 'x' | 'y'): boolean => axes === 'both' || axes === axis

/**
 * The plot under the pointer, as an interaction sees it: move its views in pixels, whatever they show.
 *
 * @example
 * ```ts
 * import { AxisView, InteractionArea } from '@plotkit/core'
 * const x = new AxisView({ domain: [0, 100] })
 * const area = new InteractionArea({ x, y: new AxisView({ domain: [0, 1] }), left: 40, top: 0, right: 340, bottom: 200 })
 * area.zoomAt(2, { x: 40, y: 100 })
 * console.log(x.start, x.end) // 0, 50: zoomed around the left edge
 * ```
 */
export class InteractionArea {
  readonly x: AxisView
  readonly y: AxisView
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly polar: boolean
  readonly showSelection: (selection: AxisSelection | null, fill?: string) => void

  constructor({ x, y, left, top, right, bottom, polar = false, showSelection = () => {} }: InteractionAreaOptions) {
    this.x = x
    this.y = y
    this.left = left
    this.top = top
    this.right = right
    this.bottom = bottom
    this.polar = polar
    this.showSelection = showSelection
  }

  /** The axes that a point is about: both inside the area, one over the labels of an axis, none in a corner. */
  axesAt(xPixels: number, yPixels: number): InteractionAxes | 'none' {
    const isBeside = xPixels < this.left || xPixels > this.right
    const isBelow = yPixels < this.top || yPixels > this.bottom

    if (isBeside && isBelow) return 'none'

    if (isBeside) return 'y'

    return isBelow ? 'x' : 'both'
  }

  /** Moves what is drawn by some pixels. */
  panBy(xPixels: number, yPixels: number, axes: InteractionAxes | 'none' = 'both'): void {
    if (this.polar) return

    if (xPixels !== 0 && moves(axes, 'x')) this.x.panBy(-xPixels / (this.right - this.left))

    if (yPixels !== 0 && moves(axes, 'y')) this.y.panBy(yPixels / (this.bottom - this.top))
  }

  /** Zooms by a factor (2 shows half as much) around a point, or around the middle. */
  zoomAt(factor: number, point: { x: number; y: number } | null, axes: InteractionAxes | 'none' = 'both'): void {
    if (this.polar) {
      if (moves(axes, 'y')) this.y.zoomBy(factor, 0)

      return
    }

    if (moves(axes, 'x')) this.x.zoomBy(factor, point === null ? 0.5 : (point.x - this.left) / (this.right - this.left))

    if (moves(axes, 'y')) this.y.zoomBy(factor, point === null ? 0.5 : (this.bottom - point.y) / (this.bottom - this.top))
  }

  /** Shows the whole domain again. */
  reset(axes: InteractionAxes | 'none' = 'both'): void {
    if (moves(axes, 'x')) this.x.reset()

    if (moves(axes, 'y')) this.y.reset()
  }

  /** The values at a point, kept inside the area. */
  readValues(xPixels: number, yPixels: number): readonly [x: number, y: number] {
    const across = Math.min(1, Math.max(0, (xPixels - this.left) / (this.right - this.left)))
    const up = Math.min(1, Math.max(0, (this.bottom - yPixels) / (this.bottom - this.top)))

    return [this.x.fromFraction(across), this.y.fromFraction(up)]
  }
}

/**
 * The axes two sets have in common.
 * @example
 *
 * @internal
 */
export const intersectAxes = (first: InteractionAxes | 'none', second: InteractionAxes | 'none'): InteractionAxes | 'none' => {
  if (first === 'both') return second

  return second === 'both' || first === second ? first : 'none'
}
