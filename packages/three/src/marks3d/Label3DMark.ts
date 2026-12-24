import type { MarkOptions } from '../marks/Mark.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import { TextMesh, type TextStyle } from '../text/TextMesh.js'
import { isInPlot } from './isInPlot.js'
import { Mark3D } from './Mark3D.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** A text at a point of space. */
export interface PlotLabel3D extends TextStyle {
  text: string
  x: number
  y: number
  z: number
  /** Moves the text from its point, right and down, in pixels. Default: 0 and 0. */
  offset?: readonly [right: number, down: number]
}

/** The options of a `Label3DMark`. Its text style is that of every label that sets no other. */
export interface Label3DMarkOptions extends MarkOptions, TextStyle, MovingMarkOptions {
  labels: readonly PlotLabel3D[]
}

const isShown = (fraction: number): boolean => fraction >= -1e-6 && fraction <= 1 + 1e-6

/** In front of the marks, behind nothing. */
const FRONT = 0.97

/**
 * Texts at points of space, which face the reader and keep their size. They paint over what is in front of them.
 *
 * @example
 * ```ts
 * import { Label3DMark, Plot3D } from '@plotkit/three'
 * const plot = new Plot3D({ x: [0, 10], y: [0, 10], z: [0, 10] })
 * plot.add(new Label3DMark({ labels: [{ text: 'Summit', x: 4, y: 6, z: 9, offset: [0, -10] }], weight: 600 }))
 * ```
 */
export class Label3DMark extends Mark3D<Label3DMarkOptions> {
  protected readonly mesh = new TextMesh()

  constructor(options: Label3DMarkOptions) {
    super(options)
    this.mesh.matrix.makeTranslation(0, 0, FRONT)
    this.mesh.matrixAutoUpdate = false
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<Label3DMarkOptions> {
    return { labels: 'places' }
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected override draw(frame: PlotFrame3D): void {
    const { labels, layer: _layer, ...style } = this.options

    this.mesh.write(
      labels.flatMap(({ offset = [0, 0], z, ...label }) => {
        const place = [frame.x.toFraction(label.x), frame.y.toFraction(label.y), frame.z.toFraction(z)] as const

        if (!place.every(fraction => isShown(fraction))) return []

        const [x, y] = frame.space.project(...place)

        const placed = { ...style, ...label, x: x + offset[0], y: y + offset[1] }

        return isInPlot(placed, frame) ? [placed] : []
      }),
      frame,
    )
  }
}
