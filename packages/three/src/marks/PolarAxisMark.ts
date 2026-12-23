import type { PlotFrame, PlotMargin } from '../PlotFrame.js'
import { type PlacedText, TextMesh, type TextStyle } from '../text/TextMesh.js'
import { readTicks, readTurnTicks } from './axisTicks.js'
import { isFullTurn, placeFraction } from './framePosition.js'
import { Mark, type MarkOptions } from './Mark.js'

/** The options of a `PolarAxisMark`. */
export interface PolarAxisMarkOptions extends MarkOptions, Pick<TextStyle, 'color' | 'font' | 'size' | 'weight'> {
  /** How many labels around the circle, evenly spaced. Default: 12, or one for each name of a list. */
  xTicks?: number
  /** About how many labels from the centre out. Default: from the radius. */
  yTicks?: number
  /** Writes an angle's value. Default: rounded, with a degree sign; the scale's own format for names and dates. */
  formatX?: (value: number) => string
  /** Writes a radius' value. Default: the y scale's own format. */
  formatY?: (value: number) => string
  /** The x the radius' labels stand along. Default: the start of the x view. */
  labelsAt?: number
}

const GAP = 12

/**
 * The values around a polar plot and from its centre out.
 *
 * @example
 * ```ts
 * import { Plot, PolarAxisMark } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 360], y: [0, 50], projection: { startDegrees: 0 } })
 * plot.add(new PolarAxisMark({ xTicks: 8, labelsAt: 45 }))
 * ```
 */
export class PolarAxisMark extends Mark<PolarAxisMarkOptions> {
  protected readonly text = new TextMesh()

  constructor(options: PolarAxisMarkOptions = {}) {
    super(options)
    this.add(this.text)
  }

  override measure(_frame: PlotFrame, margin: PlotMargin): void {
    const room = (this.options.size ?? 12) * 2 + GAP

    margin.left = Math.max(margin.left, room)
    margin.right = Math.max(margin.right, room)
    margin.top = Math.max(margin.top, room - GAP / 2)
    margin.bottom = Math.max(margin.bottom, room - GAP / 2)
  }

  override update(frame: PlotFrame): void {
    const { polar } = frame

    this.text.visible = polar !== null
    if (polar === null) return

    const { xTicks, yTicks, formatX, formatY, labelsAt = frame.x.start, layer: _layer, ...style } = this.options
    const radius = polar.outerRadius - polar.innerRadius
    const ticks = readTicks(frame.y, radius, 'vertical', yTicks)
    const turn = readTurnTicks(frame.x, isFullTurn(polar), xTicks)
    const texts: PlacedText[] = []

    for (const across of turn.fractions) {
      const [x, y] = placeFraction(frame, across, 1 + GAP / radius)

      texts.push({ opacity: 0.8, ...style, text: (formatX ?? turn.format)(frame.x.fromFraction(across)), x, y })
    }

    for (const value of ticks.values) {
      const [x, y] = placeFraction(frame, frame.x.toFraction(labelsAt), frame.y.toFraction(value))

      texts.push({ opacity: 0.65, ...style, text: (formatY ?? ticks.format)(value), x: x + 4, y, align: 'left' })
    }

    this.text.write(texts, frame)
  }

  override dispose(): void {
    super.dispose()
    this.text.dispose()
  }
}
