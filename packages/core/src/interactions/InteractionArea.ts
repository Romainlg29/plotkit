import type { AxisView } from '../AxisView.js'
import type { OrbitView } from '../OrbitView.js'
import type { Domain } from '../scale.js'
import type { ValueReader } from './read.js'
import type { PartPicker } from './select.js'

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
  /** Where a 3D plot is seen from: with both axes, zooming and panning move this view, and with one that axis' own. */
  orbit?: OrbitView | null
  /** Shows a selection while it is dragged, and takes it away with null. */
  showSelection?: (selection: AxisSelection | null, fill?: string) => void
  /** What reads values one by one, for keys. Default: none. */
  reader?: ValueReader | null
  /** What finds the parts of marks, to select them. Default: none. */
  picker?: PartPicker | null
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
  /** Null for a flat plot. */
  readonly orbit: OrbitView | null
  readonly showSelection: (selection: AxisSelection | null, fill?: string) => void
  readonly reader: ValueReader | null
  readonly picker: PartPicker | null

  constructor(options: InteractionAreaOptions) {
    const { x, y, left, top, right, bottom, polar = false, orbit = null, showSelection = () => {}, reader = null, picker = null } = options

    this.x = x
    this.y = y
    this.left = left
    this.top = top
    this.right = right
    this.bottom = bottom
    this.polar = polar
    this.orbit = orbit
    this.showSelection = showSelection
    this.reader = reader
    this.picker = picker
  }

  /** The axes that a point is about: both inside the area, one over the labels of an axis, none in a corner. */
  axesAt(xPixels: number, yPixels: number): InteractionAxes | 'none' {
    if (this.orbit !== null) return 'both'

    const isBeside = xPixels < this.left || xPixels > this.right
    const isBelow = yPixels < this.top || yPixels > this.bottom

    if (isBeside && isBelow) return 'none'

    if (isBeside) return 'y'

    return isBelow ? 'x' : 'both'
  }

  /** Moves what is drawn by some pixels. */
  panBy(xPixels: number, yPixels: number, axes: InteractionAxes | 'none' = 'both'): void {
    if (this.polar) return

    if (this.orbit !== null) {
      this.panOrbit(this.orbit, xPixels, yPixels, axes)

      return
    }

    if (xPixels !== 0 && moves(axes, 'x')) this.x.panBy(-xPixels / (this.right - this.left))

    if (yPixels !== 0 && moves(axes, 'y')) this.y.panBy(yPixels / (this.bottom - this.top))
  }

  /** Moves the view by fractions of what it shows, right and up, as keys do: with the transition of each view. */
  moveBy(across: number, upwards: number): void {
    if (this.orbit !== null) this.orbit.panBy(-across, -upwards, this.orbit.transition)
    else {
      if (across !== 0) this.x.panBy(across, this.x.transition)

      if (upwards !== 0) this.y.panBy(upwards, this.y.transition)
    }
  }

  /**
   * Zooms by a factor (2 shows half as much) around a point, or around the middle. `isStep` lets views glide there, for a key; without
   * it they follow at once, as they do the wheel.
   */
  zoomAt(factor: number, point: { x: number; y: number } | null, axes: InteractionAxes | 'none' = 'both', isStep = false): void {
    if (this.orbit !== null && axes === 'both' && !this.polar) {
      this.zoomOrbit(this.orbit, { factor, transition: isStep && this.orbit.transition }, point)

      return
    }

    // In a 3D plot the pointer is over no one value of an axis
    const around = this.orbit === null ? point : null
    const [across, up] = around === null ? [0.5, 0.5] : [(around.x - this.left) / (this.right - this.left), (this.bottom - around.y) / (this.bottom - this.top)]
    const zoom = (view: AxisView, anchor: number): void => view.zoomBy(factor, anchor, isStep && view.transition)

    if (!this.polar && moves(axes, 'x')) zoom(this.x, across)

    if (moves(axes, 'y')) zoom(this.y, this.polar ? 0 : up)
  }

  /** Shows the whole domain again. */
  reset(axes: InteractionAxes | 'none' = 'both'): void {
    if (axes === 'both') this.orbit?.reset()

    if (moves(axes, 'x')) this.x.reset()

    if (moves(axes, 'y')) this.y.reset()
  }

  /** The values at a point, kept inside the area. */
  readValues(xPixels: number, yPixels: number): readonly [x: number, y: number] {
    const across = Math.min(1, Math.max(0, (xPixels - this.left) / (this.right - this.left)))
    const up = Math.min(1, Math.max(0, (this.bottom - yPixels) / (this.bottom - this.top)))

    return [this.x.fromFraction(across), this.y.fromFraction(up)]
  }

  protected zoomOrbit(
    orbit: OrbitView,
    { factor, transition }: { factor: number; transition: AxisView['transition'] },
    point: { x: number; y: number } | null,
  ): void {
    const { side } = this
    const [x, y] = point === null ? [0, 0] : [(point.x - (this.left + this.right) / 2) / side, ((this.top + this.bottom) / 2 - point.y) / side]

    orbit.zoomBy(factor, x, y, transition)
  }

  /** The shorter side, which an orbit view measures its moves with. */
  protected get side(): number {
    return Math.max(1, Math.min(this.right - this.left, this.bottom - this.top))
  }

  /** Moves the plot with the pointer, or the values along one axis as far as the pointer went along it on screen. */
  protected panOrbit(orbit: OrbitView, xPixels: number, yPixels: number, axes: InteractionAxes | 'none'): void {
    const { side } = this

    if (axes === 'both') orbit.panBy(xPixels / side, -yPixels / side)

    if (axes === 'both' || axes === 'none') return

    const { right, up } = orbit.directions
    const index = axes === 'x' ? 0 : 1
    const moved = (xPixels * right[index] - yPixels * up[index]) / (side * orbit.zoom)

    if (moved !== 0) this[axes].panBy(-moved)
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
