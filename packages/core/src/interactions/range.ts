import type { AxisView } from '../AxisView.js'
import { DragInteraction, type DragOptions } from './drag.js'
import type { InteractionDrag, InteractionPoint } from './Interaction.js'
import type { InteractionArea, InteractionAxes } from './InteractionArea.js'
import { isPressOf } from './keys.js'

/** The options of a `DragRange`. */
export interface DragRangeOptions extends Omit<DragOptions, 'axes'> {
  /** What it moves: the view of another plot. */
  view: AxisView
  /** The axis of the plot dragged on that shows the whole of it. Default: `'x'`. */
  axis?: 'x' | 'y'
}

/** What a press takes hold of. */
type RangePart = 'start' | 'end' | 'range' | 'outside'

/** How far from an edge a press still takes it, in pixels: a finger hides what it points at. */
const REACH = { mouse: 8, touch: 20 } as const
/** One press of an arrow, as a fraction of what is shown. */
const KEY_STEP = 0.1
const KEY_FACTOR = 1.25

/**
 * Moves the view of another plot from one that shows the whole of it: drag an edge of its range, or the range itself. A press
 * outside brings the range there, a double click shows everything, and the arrows, plus and minus do the same with keys.
 * `RangeSliderMark` of `@plotkit/three` comes with one, and draws the range.
 *
 * @example
 * ```ts
 * import { DragRange } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const detail = new Plot({ x: [0, 100], y: [0, 1] })
 * const overview = new Plot({ x: [0, 100], y: [0, 1] }).add(new DragRange({ view: detail.x }))
 * ```
 */
export class DragRange extends DragInteraction<DragRangeOptions> {
  override get touchAxes(): InteractionAxes | 'none' {
    return super.touchAxes === 'none' ? 'none' : this.axis
  }

  override drag(event: PointerEvent, { area, x, y }: InteractionPoint): InteractionDrag | null {
    if (area.polar || area.orbit !== null || !this.hasButton(event)) return null

    const { view } = this.options
    const { start, end } = view
    const pressed = this.pick(x, y)
    const part = this.findPart(area, pressed, event.pointerType === 'touch' ? REACH.touch : REACH.mouse)

    if (part === 'outside') view.panBy(this.readFraction(area, pressed) - 0.5)

    // Keeps what was pressed under the pointer, rather than bringing the edge there
    const edge = part === 'start' || part === 'end' ? this.placeEdges(area)[part] : pressed
    const held = this.readFraction(area, pressed)

    return {
      move: (xPixels, yPixels) => {
        const position = this.pick(xPixels, yPixels)

        if (part === 'start' || part === 'end') this.moveEdge(area, part, edge + position - pressed)
        else view.panBy(this.readFraction(area, position) - held)
      },
      cancel: () => view.setRange(start, end, false),
    }
  }

  override doubleClick(_event: MouseEvent, { area }: InteractionPoint): boolean {
    if (area.polar || area.orbit !== null) return false

    this.options.view.reset()

    return true
  }

  override keyDown(event: KeyboardEvent): boolean {
    const { view } = this.options
    const [back, forth] = this.axis === 'x' ? (['ArrowLeft', 'ArrowRight'] as const) : (['ArrowDown', 'ArrowUp'] as const)

    if (isPressOf(back, event)) view.panBy(-KEY_STEP, view.transition)
    else if (isPressOf(forth, event)) view.panBy(KEY_STEP, view.transition)
    else if (isPressOf(['+', '='], event)) view.zoomBy(KEY_FACTOR, 0.5, view.transition)
    else if (isPressOf(['-', '_'], event)) view.zoomBy(1 / KEY_FACTOR, 0.5, view.transition)
    else return false

    return true
  }

  override readCursor({ area, x, y }: InteractionPoint): string | null {
    if (area.polar || area.orbit !== null) return null

    const part = this.findPart(area, this.pick(x, y), REACH.mouse)

    if (part === 'outside') return 'pointer'

    if (part === 'range') return 'grab'

    return this.axis === 'x' ? 'ew-resize' : 'ns-resize'
  }

  protected get axis(): 'x' | 'y' {
    return this.options.axis ?? 'x'
  }

  /** The coordinate along the axis. */
  protected pick(xPixels: number, yPixels: number): number {
    return this.axis === 'x' ? xPixels : yPixels
  }

  /** Where the range starts and ends, in pixels of the element. */
  protected placeEdges({ x, y, left, right, top, bottom }: InteractionArea): { readonly start: number; readonly end: number } {
    const { view } = this.options
    const place = (value: number): number => (this.axis === 'x' ? left + x.toFraction(value) * (right - left) : bottom - y.toFraction(value) * (bottom - top))

    return { start: place(view.start), end: place(view.end) }
  }

  /** How far along the range a position is: 0 at its start, 1 at its end. */
  protected readFraction(area: InteractionArea, position: number): number {
    const [x, y] = area.readValues(position, position)

    return this.options.view.toFraction(this.axis === 'x' ? x : y)
  }

  protected findPart(area: InteractionArea, position: number, reach: number): RangePart {
    const { start, end } = this.placeEdges(area)
    const toStart = Math.abs(position - start)
    const toEnd = Math.abs(position - end)
    const isInside = Math.min(start, end) <= position && position <= Math.max(start, end)
    // The middle of a narrow range still moves it
    const near = isInside ? Math.min(reach, Math.abs(end - start) / 3) : reach

    if (Math.min(toStart, toEnd) <= near) return toStart < toEnd ? 'start' : 'end'

    return isInside ? 'range' : 'outside'
  }

  /** Zooms around the other edge, which then stays where it is whatever limits the view has. */
  protected moveEdge(area: InteractionArea, part: 'start' | 'end', position: number): void {
    const { view } = this.options
    const { start, end } = this.placeEdges(area)
    const fraction = this.readFraction(area, position)
    // Edges stop a pixel before they meet
    const onePixel = 1 / Math.max(1, Math.abs(end - start))
    const span = Math.max(onePixel, part === 'end' ? fraction : 1 - fraction)

    view.zoomBy(1 / span, part === 'end' ? 0 : 1)
  }
}
