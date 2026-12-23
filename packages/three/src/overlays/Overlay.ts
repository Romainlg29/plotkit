import type { Plot } from '../Plot.js'
import type { PlotFrame, PlotMargin } from '../PlotFrame.js'

/** Where HTML over a plot goes: a canvas' container, and where each plot stands on it. */
export interface OverlayStage {
  readonly container: HTMLElement
  readBox(plot: Plot): { readonly left: number; readonly top: number }
}

/** A point of the plot, in pixels from its top left, and how far to shift the element from there, as CSS lengths. */
export interface OverlayPlace {
  readonly x: number
  readonly y: number
  /** Percentages are of the element's own size: `'-50%'` centres it. */
  readonly shiftX: string
  readonly shiftY: string
}

/** The options of HTML that follows a plot. */
export interface OverlayOptions {
  /** The CSS class of the element made for it. */
  className?: string
  /** An element to move in place of one made for it. Unless it is over the canvas already, it is put there. */
  element?: HTMLElement
}

/**
 * HTML over a plot that follows it, as an `Anchor` or a `Tooltip`. Extend it for one of your own: say where it stands in
 * `findPlace`, which runs before each frame. It needs a plot on a `PlotCanvas`: a scene of your own has no page to stand on.
 *
 * @example
 * ```ts
 * import { Overlay, type OverlayPlace, type Plot } from '@plotkit/three'
 * // In the top right corner of the area, however wide the axes are
 * class CornerNote extends Overlay {
 *   protected override findPlace({ layout }: Plot): OverlayPlace {
 *     return { x: layout.right, y: layout.top, shiftX: '-100%', shiftY: '0px' }
 *   }
 * }
 * const note = new CornerNote({ className: 'note' })
 * note.element.textContent = 'Draft'
 * ```
 */
export abstract class Overlay<Options extends OverlayOptions = OverlayOptions> {
  readonly isPlotOverlay = true
  protected options: Options
  protected plot: Plot | null = null
  protected stage: OverlayStage | null = null
  protected madeElement: HTMLElement | null = null
  /** The element it put on the page, and so takes away. */
  protected placedElement: HTMLElement | null = null

  constructor(options: Options = {} as Options) {
    this.options = options
  }

  /** What stands over the plot: fill it as you like. */
  get element(): HTMLElement {
    // Made late, so that a server can make the plot
    return this.options.element ?? (this.madeElement ??= document.createElement('div'))
  }

  /** Changes some options and keeps the others. An option set to undefined goes back to its default. */
  setOptions(options: Partial<Options>): void {
    this.options = { ...this.options, ...options }
    this.show()
  }

  /** Called by the plot it is added to, and again when the plot's canvas or cursor is another. @internal */
  connect(plot: Plot, stage: OverlayStage | null): void {
    this.plot = plot
    this.stage = stage
    this.show()
  }

  /** Called by the plot it is removed from. @internal */
  disconnect(): void {
    this.plot = null
    this.stage = null
    this.takeAway()
  }

  /** Moves the element to its place. The plot calls it before each frame. */
  follow = (): void => {
    const { plot, stage } = this

    if (plot === null || stage === null) return

    const place = this.findPlace(plot)
    const { style } = this.element

    style.visibility = place === null ? 'hidden' : 'visible'
    if (place === null) return

    const { left, top } = stage.readBox(plot)

    style.transform = `translate(${left + place.x}px, ${top + place.y}px) translate(${place.shiftX}, ${place.shiftY})`
  }

  /** Adds to the plot's automatic margin what it needs beyond the axes, whose room is in it already. A `Legend` stands there. */
  measureOutside(_frame: PlotFrame, _margin: PlotMargin): void {}

  /** Takes it off the page. */
  dispose(): void {
    this.disconnect()
  }

  /** Where it stands now; null to hide it. */
  protected abstract findPlace(plot: Plot): OverlayPlace | null

  protected show(): void {
    const { stage } = this

    if (stage === null) {
      this.takeAway()

      return
    }

    const { element } = this

    if (this.placedElement !== null && this.placedElement !== element) this.takeAway()

    if (this.options.className !== undefined) element.className = this.options.className

    if (!stage.container.contains(element)) {
      Object.assign(element.style, { position: 'absolute', left: '0', top: '0', visibility: 'hidden', willChange: 'transform' })
      stage.container.append(element)
      this.placedElement = element
    }

    this.follow()
  }

  protected takeAway(): void {
    this.placedElement?.remove()
    this.placedElement = null
  }
}
