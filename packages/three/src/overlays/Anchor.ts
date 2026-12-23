import type { Plot } from '../Plot.js'
import { Overlay, type OverlayOptions, type OverlayPlace } from './Overlay.js'
import { setContent } from './setContent.js'

/** The options of an `Anchor`. */
export interface AnchorOptions extends OverlayOptions {
  /** The value of each view it stands at. */
  x: number
  y: number
  /** Its height, in a 3D plot. Default: the floor. */
  z?: number
  /** What it shows: a text, or an element such as a button. Default: what you put in `element`. */
  content?: string | Node
}

/**
 * HTML at a value of the plot, such as a button or a rich label. It follows pan and zoom, and hides outside the plot's area.
 * For plain text in numbers, `LabelMark` is faster.
 *
 * @example
 * ```ts
 * import { Anchor, Chart, LineMark } from '@plotkit/three'
 * const button = document.createElement('button')
 * button.textContent = 'Details'
 * const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')! })
 * chart.add(new LineMark({ data: [2, 8, 3, 9] }), new Anchor({ x: 1, y: 8, content: button }))
 * ```
 */
export class Anchor extends Overlay<AnchorOptions> {
  protected override findPlace(plot: Plot): OverlayPlace | null {
    const { x, y, z } = this.options
    const pixels = plot.toVisiblePixels(x, y, z)

    return pixels === null ? null : { x: pixels[0], y: pixels[1], shiftX: '-50%', shiftY: '-50%' }
  }

  protected override show(): void {
    const { content } = this.options

    if (this.stage !== null && content !== undefined) setContent(this.element, content)

    super.show()
  }
}
