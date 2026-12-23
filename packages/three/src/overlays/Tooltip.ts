import type { Plot } from '../Plot.js'
import type { PlotHit } from '../PlotPoint.js'
import { Overlay, type OverlayOptions, type OverlayPlace, type OverlayStage } from './Overlay.js'
import { setContent } from './setContent.js'

/** What the reader points at, for the content of a tooltip. */
export interface TooltipPoint {
  readonly x: number
  readonly y: number
  /** The height in a 3D plot; NaN in a flat one. */
  readonly z: number
  /** The mark there and the number of its part, as `plot.hit`. */
  readonly hit: PlotHit | null
}

/** The options of a `Tooltip`. */
export interface TooltipOptions extends OverlayOptions {
  /** What it shows at a point: a text, an element, or null for nothing. Default: what you put in `element`. */
  content?: (point: TooltipPoint) => string | Node | null
}

/** From the pointer, in pixels. */
const DISTANCE = 12

/**
 * HTML that follows the pointer over the plot, on the side with more room, and hides when it leaves. It comes without a
 * style: give it a `className`. For the sample nearest to the pointer, use `findNearest` of the series.
 *
 * @example
 * ```ts
 * import { SampleSeries } from '@plotkit/core'
 * import { Chart, LineMark, Tooltip } from '@plotkit/three'
 * const loads = new SampleSeries({ y: [2, 8, 3, 9] })
 * const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')! })
 * chart.add(
 *   new LineMark({ data: loads }),
 *   new Tooltip({ className: 'tooltip', content: ({ x }) => `${loads.getY(loads.findNearest(x) ?? 0)} kW` }),
 * )
 * ```
 */
export class Tooltip extends Overlay<TooltipOptions> {
  protected stopCursor: (() => void) | null = null

  override connect(plot: Plot, stage: OverlayStage | null): void {
    this.stopCursor?.()
    // Moves without a frame: a pointer alone draws nothing
    this.stopCursor = plot.cursor.subscribe(this.follow)
    super.connect(plot, stage)
  }

  override disconnect(): void {
    this.stopCursor?.()
    this.stopCursor = null
    super.disconnect()
  }

  protected override findPlace(plot: Plot): OverlayPlace | null {
    const { cursor } = plot

    if (!cursor.active || (cursor.source !== null && cursor.source !== plot) || !this.fill(plot)) return null

    const [x, y] = plot.toPixels(cursor.x, cursor.y, cursor.z)

    return { x, y, shiftX: x > plot.layout.width / 2 ? `calc(-100% - ${DISTANCE}px)` : `${DISTANCE}px`, shiftY: '-50%' }
  }

  /** Returns whether there is something to show. */
  protected fill(plot: Plot): boolean {
    const { content } = this.options

    if (content === undefined) return true

    const { x, y, z } = plot.cursor
    const shown = content({
      x,
      y,
      z,
      // Read only by a content that asks: finding it takes some work
      get hit() {
        return plot.hit
      },
    })

    if (shown !== null) setContent(this.element, shown)

    return shown !== null
  }

  protected override show(): void {
    super.show()
    // Under the pointer it would take the pointer from the plot
    if (this.placedElement !== null) this.placedElement.style.pointerEvents = 'none'
  }
}
