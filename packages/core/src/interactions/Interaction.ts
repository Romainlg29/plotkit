import { type InteractionArea, type InteractionAxes, intersectAxes } from './InteractionArea.js'
import type { KeyBinding } from './keys.js'

/** The options most interactions take. */
export interface InteractionOptions {
  /** Which axes it moves. Over an axis' labels it moves only that one. Default: `'both'`. */
  axes?: InteractionAxes
  /**
   * Keys to hold for it, such as `'Shift'`, `'z'` or `'Control+Shift'`; with a list, any of them. One whose keys are held
   * goes before one that needs none. Default: none.
   */
  keys?: KeyBinding
}

/** Where an event is: the plot, and the point in CSS pixels from the element's top left. */
export interface InteractionPoint {
  readonly area: InteractionArea
  readonly x: number
  readonly y: number
}

/** A drag that an interaction took: it gets every move until the pointer is up. */
export interface InteractionDrag {
  move(xPixels: number, yPixels: number): void
  /** The pointer is up. */
  end?(): void
  /** Another finger came down, Escape was pressed or the browser took the pointer: undo what is not finished. */
  cancel?(): void
}

/** What two fingers did since their last move. */
export interface InteractionPinch extends InteractionPoint {
  /** How much further apart they are. */
  readonly factor: number
  readonly xPixels: number
  readonly yPixels: number
}

/**
 * Something the reader can do to a plot with the pointer, the wheel or keys. Extend it for one of your own and implement the
 * methods for what it answers to; each returns whether it took the event. It holds no plot, so several can share one.
 *
 * @example
 * ```ts
 * import { Interaction, type InteractionPoint } from '@plotkit/core'
 * // Turning the wheel moves half a screen
 * class PageWheel extends Interaction {
 *   override wheel(event: WheelEvent, { area }: InteractionPoint): boolean {
 *     area.x.panBy(Math.sign(event.deltaY) / 2)
 *     return true
 *   }
 * }
 * const interaction = new PageWheel({ keys: 'p' })
 * ```
 */
export abstract class Interaction<Options extends InteractionOptions = InteractionOptions> {
  readonly isPlotInteraction = true
  protected options: Options

  constructor(options: Options = {} as Options) {
    this.options = options
  }

  /** The keys to hold for it. */
  get keys(): KeyBinding | undefined {
    return this.options.keys
  }

  /** Changes some options and keeps the others. An option set to undefined goes back to its default. */
  setOptions(options: Partial<Options>): void {
    this.options = { ...this.options, ...options }
  }

  /** What one finger is for: the page scrolls with it along the other axis. */
  get touchAxes(): InteractionAxes | 'none' {
    return 'none'
  }

  /** What a screen reader says of how to read the chart with keys. Null for an interaction that reads nothing. */
  get readingHint(): string | null {
    return null
  }

  wheel?(event: WheelEvent, point: InteractionPoint): boolean
  /** A button went down, or a finger. Return what follows the pointer, or null to leave it to another interaction. */
  drag?(event: PointerEvent, point: InteractionPoint): InteractionDrag | null
  pinch?(pinch: InteractionPinch): boolean
  /** A press that did not move, once it is up. A drag may have started with it. */
  click?(event: PointerEvent, point: InteractionPoint): boolean
  doubleClick?(event: MouseEvent, point: InteractionPoint): boolean
  /** A key went down with the pointer over the plot, at `point`, or the focus on it (null). It checks the key itself. */
  keyDown?(event: KeyboardEvent, area: InteractionArea, point: InteractionPoint | null): boolean

  /** The CSS cursor of the pointer at a point, for what a press would do there; null to leave it to another interaction. */
  readCursor?(point: InteractionPoint): string | null

  /** The axes to move for an event at a point: its own, less those the point is not about. */
  protected axesAt({ area, x, y }: InteractionPoint): InteractionAxes | 'none' {
    return intersectAxes(this.options.axes ?? 'both', area.axesAt(x, y))
  }
}
