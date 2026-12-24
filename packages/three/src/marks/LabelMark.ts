import type { PlotFrame } from '../PlotFrame.js'
import { TextMesh, type TextStyle } from '../text/TextMesh.js'
import { removeOverlaps } from '../text/fitText.js'
import { placeValue } from './framePosition.js'
import { Mark, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** A text at a value of each view. */
export interface PlotLabel extends TextStyle {
  text: string
  x: number
  y: number
  /** Moves the text from its point, right and down, in pixels. Default: 0 and 0. */
  offset?: readonly [right: number, down: number]
}

/** The options of a `LabelMark`. Its text style is that of every label that sets no other. */
export interface LabelMarkOptions extends ViewedMarkOptions, TextStyle, MovingMarkOptions {
  labels: readonly PlotLabel[]
  /** `'hide'` leaves out a label that would cover one before it in the list: put those that matter first. Default: `'show'`. */
  overlap?: 'show' | 'hide'
}

/**
 * Texts at values of the plot, in one draw. They keep their size as the plot zooms, and go when their point leaves its area.
 *
 * @example
 * ```ts
 * import { LabelMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 10], y: [0, 10] })
 * plot.add(new LabelMark({ labels: [{ text: 'Peak', x: 4, y: 9, offset: [0, -10] }], weight: 600 }))
 * ```
 */
export class LabelMark extends Mark<LabelMarkOptions> {
  protected readonly mesh = new TextMesh()

  constructor(options: LabelMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<LabelMarkOptions> {
    return { labels: 'places' }
  }

  override update(frame: PlotFrame): void {
    const { labels, xView, yView, layer: _layer, overlap = 'show', ...style } = this.options
    const views = { x: xView, y: yView }

    const placed = labels.flatMap(({ offset, ...label }) => {
      const [x, y] = placeValue(frame, label.x, label.y, views)
      const isInside = x >= frame.left - 1 && x <= frame.right + 1 && y >= frame.top - 1 && y <= frame.bottom + 1

      return isInside ? [{ ...style, ...label, x: x + (offset?.[0] ?? 0), y: y + (offset?.[1] ?? 0) }] : []
    })

    this.mesh.write(overlap === 'hide' ? removeOverlaps(placed, frame) : placed, frame)
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.xView, this.options.yView]
  }
}
