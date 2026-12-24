import type { PlotFrame, PlotMargin } from '../PlotFrame.js'
import { TextMesh, type TextStyle } from '../text/TextMesh.js'
import { Mark, type MarkOptions } from './Mark.js'

/** The options of a `TitleMark`. */
export interface TitleMarkOptions extends MarkOptions, Omit<TextStyle, 'baseline' | 'angleDegrees'> {
  text: string
}

/** Between the title and what is under it. */
const GAP = 6

/**
 * A line of text over the plot, which makes room for it. It is in saved images too.
 *
 * @example
 * ```ts
 * import { AxesMark, LineMark, Plot, TitleMark } from '@plotkit/three'
 * const plot = new Plot().add(new TitleMark({ text: 'Load over a day' }), new AxesMark(), new LineMark({ data: [2, 8, 3, 9] }))
 * ```
 */
export class TitleMark extends Mark<TitleMarkOptions> {
  protected readonly mesh = new TextMesh()
  /** From the plot's area to where the axes end. */
  protected offset = 0

  constructor(options: TitleMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  /** Nothing of a 3D plot is on it. @internal */
  findHit(): null {
    return null
  }

  override measureOutside(_frame: PlotFrame, margin: PlotMargin): void {
    this.offset = margin.top
    margin.top += (this.options.size ?? 13) + GAP
  }

  override update(frame: PlotFrame): void {
    const { text, layer: _layer, name: _name, align = 'left', ...style } = this.options
    const x = { left: frame.left, center: (frame.left + frame.right) / 2, right: frame.right }[align]

    this.mesh.write([{ size: 13, weight: 600, ...style, align, text, x, y: frame.top - this.offset - GAP, baseline: 'alphabetic' }], frame)
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }
}
