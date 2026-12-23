import { DragInteraction, type DragOptions } from './drag.js'
import { Interaction, type InteractionDrag, type InteractionOptions, type InteractionPoint } from './Interaction.js'

/** One thing drawn: a mark, and the number of its sample, bar or slice in the order of the data. */
export interface PickedPart {
  readonly mark: { readonly name: string }
  readonly index: number
}

/** Several things that one mark draws. */
export interface PickedParts {
  readonly mark: { readonly name: string }
  /** The numbers of the samples, bars or slices, in the order of the data. */
  readonly indices: readonly number[]
}

/** Finds what is drawn at a place, for interactions that select. A plot gives its own to an `InteractionArea`. */
export interface PartPicker {
  /** What is at a point, in CSS pixels from the element's top left. */
  findAt(xPixels: number, yPixels: number): PickedPart | null
  /** What is inside an outline: x and y of each corner, in the same pixels. Marks without any are left out. */
  findInside(outline: readonly number[]): readonly PickedParts[]
  /** Shows an outline while it is drawn, and takes it away with null. */
  showOutline(outline: readonly number[] | null, stroke?: string): void
}

/** The options of a `ClickSelect`. */
export interface ClickSelectOptions extends Pick<InteractionOptions, 'keys'> {
  /** Called with what was clicked, null for nothing, and the event: its `shiftKey` can mean "one more". */
  onSelect?: (part: PickedPart | null, event: PointerEvent) => void
}

/**
 * Clicks a point, a bar, a slice or a line, and gives you which. A drag stays free for panning. Show the result with the
 * `selected` option of the mark.
 *
 * @example
 * ```ts
 * import { ClickSelect } from '@plotkit/core'
 * import { Plot, ScatterMark } from '@plotkit/three'
 * const points = new ScatterMark({ data: [3, 1, 2], radius: 6 })
 * const plot = new Plot().add(points)
 * plot.add(...plot.createInteractions(), new ClickSelect({ onSelect: part => points.setOptions({ selected: part && [part.index] }) }))
 * ```
 */
export class ClickSelect extends Interaction<ClickSelectOptions> {
  override click(event: PointerEvent, { area, x, y }: InteractionPoint): boolean {
    if (area.picker === null) return false

    this.options.onSelect?.(area.picker.findAt(x, y), event)

    return true
  }
}

/** The options of a `LassoSelect`. */
export interface LassoSelectOptions extends Omit<DragOptions, 'axes'> {
  /** Called when the pointer is up, with what is inside the outline drawn: an entry for each mark that has something there. */
  onSelect?: (parts: readonly PickedParts[], event: PointerEvent) => void
  /** The colour of the outline. Default: the plot's ink. */
  stroke?: string
}

/** A corner of the outline every few pixels is as smooth as the hand. */
const STEP_PIXELS = 3

/**
 * Draws an outline around points, bars or anything else, and gives you which are inside, in a flat, polar or 3D plot. For a box, use
 * the `onSelectParts` of a `DragSelect`.
 *
 * @example
 * ```ts
 * import { LassoSelect } from '@plotkit/core'
 * import { Plot, ScatterMark } from '@plotkit/three'
 * const points = new ScatterMark({ data: [3, 1, 2], radius: 6 })
 * const plot = new Plot().add(points)
 * plot.add(new LassoSelect({ onSelect: ([parts]) => points.setOptions({ selected: parts?.indices ?? null }) }))
 * ```
 */
export class LassoSelect extends DragInteraction<LassoSelectOptions> {
  override drag(event: PointerEvent, point: InteractionPoint): InteractionDrag | null {
    const { picker } = point.area

    if (picker === null || point.area.axesAt(point.x, point.y) !== 'both' || !this.hasButton(event)) return null

    const outline = [point.x, point.y]

    return {
      move: (xPixels, yPixels) => {
        if (Math.abs(xPixels - outline.at(-2)!) + Math.abs(yPixels - outline.at(-1)!) < STEP_PIXELS) return

        outline.push(xPixels, yPixels)
        picker.showOutline(outline, this.options.stroke)
      },
      end: () => {
        picker.showOutline(null)
        // Two corners have nothing inside: it was a click
        if (outline.length > 4) this.options.onSelect?.(picker.findInside(outline), event)
      },
      cancel: () => picker.showOutline(null),
    }
  }
}
