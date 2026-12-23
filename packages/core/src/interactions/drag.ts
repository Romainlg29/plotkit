import { Interaction, type InteractionDrag, type InteractionOptions, type InteractionPoint } from './Interaction.js'
import { type AxisSelection, type InteractionArea, type InteractionAxes, moves } from './InteractionArea.js'
import type { PickedParts } from './select.js'

/** A button of the mouse. A finger or a pen is the left one. */
export type PointerButton = 'left' | 'middle' | 'right'

/** The options of interactions that follow a drag. */
export interface DragOptions extends InteractionOptions {
  /** Default: `'left'`. */
  button?: PointerButton
}

const BUTTONS = { left: 0, middle: 1, right: 2 } as const

/** A shorter drag selects nothing: it was a click. */
const FEWEST_PIXELS = 4

/**
 * What dragging interactions share: the button, and the finger they take from the page.
 *
 * @internal
 */
export abstract class DragInteraction<Options extends DragOptions> extends Interaction<Options> {
  override get touchAxes(): InteractionAxes | 'none' {
    const { axes = 'both', button = 'left', keys } = this.options

    // A finger holds no key
    return button === 'left' && keys === undefined ? axes : 'none'
  }

  protected hasButton(event: PointerEvent): boolean {
    return event.button === BUTTONS[this.options.button ?? 'left']
  }
}

/** The options of a `DragPan`. */
export type DragPanOptions = DragOptions

/**
 * Moves the view with the pointer.
 *
 * @example
 * ```ts
 * import { DragPan, DragZoom } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] })
 * // Drag to zoom into a range; hold Space, or use the middle button, to pan
 * plot.add(new DragZoom({ axes: 'x' }), new DragPan({ keys: 'Space' }), new DragPan({ button: 'middle' }))
 * ```
 */
export class DragPan extends DragInteraction<DragPanOptions> {
  override drag(event: PointerEvent, point: InteractionPoint): InteractionDrag | null {
    const { area } = point
    const axes = this.axesAt(point)
    let { x, y } = point

    if (axes === 'none' || area.polar || !this.hasButton(event)) return null

    return {
      move: (xPixels, yPixels) => {
        area.panBy(xPixels - x, yPixels - y, axes)
        x = xPixels
        y = yPixels
      },
    }
  }
}

/** What selecting and zooming by a drag share: the box shown while it lasts. */
abstract class AreaDrag<Options extends DragZoomOptions> extends DragInteraction<Options> {
  override drag(event: PointerEvent, point: InteractionPoint): InteractionDrag | null {
    const { area, x: startX, y: startY } = point
    const axes = this.axesAt(point)

    if (axes === 'none' || area.polar || area.orbit !== null || !this.hasButton(event)) return null

    let selection: AxisSelection | null = null

    return {
      move: (xPixels, yPixels) => {
        const isShort = (axis: 'x' | 'y', pixels: number): boolean => !moves(axes, axis) || Math.abs(pixels) < FEWEST_PIXELS
        const [fromX, fromY] = area.readValues(Math.min(startX, xPixels), Math.max(startY, yPixels))
        const [toX, toY] = area.readValues(Math.max(startX, xPixels), Math.min(startY, yPixels))

        selection =
          isShort('x', xPixels - startX) && isShort('y', yPixels - startY)
            ? null
            : { x: moves(axes, 'x') ? [fromX, toX] : null, y: moves(axes, 'y') ? [fromY, toY] : null }
        area.showSelection(selection, this.options.fill)
      },
      end: () => {
        area.showSelection(null)
        if (selection !== null) this.select(selection, point)
      },
      cancel: () => area.showSelection(null),
    }
  }

  protected abstract select(selection: AxisSelection, point: InteractionPoint): void
}

/** The options of a `DragSelect`. */
export interface DragSelectOptions extends DragOptions {
  /** Called when the pointer is up, with the values from the lowest pixel of each axis to the highest; null for an axis it leaves out. */
  onSelect?: (selection: AxisSelection) => void
  /** Called with it, with the points, bars or anything else drawn in the box: an entry for each mark that has something there. */
  onSelectParts?: (parts: readonly PickedParts[]) => void
  /** The colour of the selection while it is dragged. Default: the plot's ink. */
  fill?: string
}

/**
 * Drags a range of x, of y or a box, and gives you its values. Show the result with a `BandMark`.
 *
 * @example
 * ```ts
 * import { DragSelect } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] })
 * plot.add(new DragSelect({ axes: 'x', onSelect: ({ x }) => console.log('from', x?.[0], 'to', x?.[1]) }))
 * ```
 */
export class DragSelect extends AreaDrag<DragSelectOptions> {
  protected select(selection: AxisSelection, { area }: InteractionPoint): void {
    const { onSelect, onSelectParts } = this.options

    onSelect?.(selection)
    if (onSelectParts !== undefined && area.picker !== null) onSelectParts(area.picker.findInside(outlineSelection(area, selection)))
  }
}

/** The corners of a selection on screen: the whole area along an axis it leaves out. */
const outlineSelection = (area: InteractionArea, { x, y }: AxisSelection): number[] => {
  const [left, right] = (x ?? [area.x.start, area.x.end]).map(value => area.left + area.x.toFraction(value) * (area.right - area.left)) as [number, number]
  const [bottom, top] = (y ?? [area.y.start, area.y.end]).map(value => area.bottom - area.y.toFraction(value) * (area.bottom - area.top)) as [number, number]

  return [left, top, right, top, right, bottom, left, bottom]
}

/** The options of a `DragZoom`. */
export type DragZoomOptions = Omit<DragSelectOptions, 'onSelect' | 'onSelectParts'>

/**
 * Zooms into the range or the box dragged.
 *
 * @example
 * ```ts
 * import { DragZoom } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] }).add(new DragZoom({ keys: 'Shift' }))
 * ```
 */
export class DragZoom extends AreaDrag<DragZoomOptions> {
  protected select({ x, y }: AxisSelection, { area }: InteractionPoint): void {
    // A box as thin as a line is a range of the other axis
    if (x !== null && x[0] !== x[1]) area.x.setRange(x[0], x[1])

    if (y !== null && y[0] !== y[1]) area.y.setRange(y[0], y[1])
  }
}
