import type { AxisView, Ticks } from '@plotkit/core'

import type { PlotFrame, PlotMargin } from '../PlotFrame.js'
import { readAtlas } from '../text/GlyphAtlas.js'
import { type PlacedText, TextMesh, type TextStyle } from '../text/TextMesh.js'
import { readTicks } from './axisTicks.js'
import { snapToPixel } from './framePosition.js'
import { Mark, type MarkOptions, type Subscribable } from './Mark.js'
import { StrokeMesh } from './StrokeMesh.js'

/** The side of the plot an axis stands on. */
export type AxisEdge = 'bottom' | 'left' | 'top' | 'right'

/** The options of an `AxisMark`. */
export interface AxisMarkOptions extends MarkOptions, Pick<TextStyle, 'color' | 'font' | 'size' | 'weight'> {
  edge: AxisEdge
  /** What the axis measures, with its unit. */
  title?: string
  /** About how many ticks. Default: from the axis' length. */
  ticks?: number
  /** Writes a tick's value. Default: the scale's own format. */
  format?: (value: number) => string
  /** Default: the plot's x view at the top and bottom, its y view on the sides. Give another for a second axis. */
  view?: AxisView
  /** How long the mark of a tick is, in pixels. Default: 5. */
  tickLength?: number
  /** The width of the axis' own line, in pixels; 0 leaves it out. Default: 1. */
  lineWidth?: number
}

/** Between a tick and its label, and between the labels and the title. */
const GAP = 5
/** Room past the ends of an axis for half a label. */
const OVERHANG = 14
const LINE_OPACITY = 0.45
const NO_TICKS: Ticks = { values: [], format: String }
const LABEL_OPACITY = 0.8

/**
 * An axis along one side of the plot, with ticks at round values. The plot makes room for it by itself.
 *
 * @example
 * ```ts
 * import { AxisMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 300], y: [0, 1] })
 * plot.add(new AxisMark({ edge: 'bottom', title: 'Distance (km)' }), new AxisMark({ edge: 'left', format: value => `${value * 100}%` }))
 * ```
 */
export class AxisMark extends Mark<AxisMarkOptions> {
  protected readonly lines = new StrokeMesh()
  protected readonly text = new TextMesh()

  constructor(options: AxisMarkOptions) {
    super(options)
    this.add(this.lines, this.text)
  }

  /** How this axis writes the values of a view, and what it measures; null when it is another view's. @internal */
  readWriting(view: AxisView, frame: PlotFrame): { title: string; format: ((value: number) => string) | undefined } | null {
    return this.readView(frame) === view ? { title: this.options.title ?? '', format: this.options.format } : null
  }

  override measure(frame: PlotFrame, margin: PlotMargin): void {
    if (frame.polar !== null) return

    const { edge, title, size = 12, tickLength = 5 } = this.options
    const titleRoom = title === undefined ? 0 : size + GAP
    const isHorizontal = this.isHorizontal()
    const labels = isHorizontal ? size : this.measureLabels(frame)

    if (!this.isShared(frame)) margin[edge] = Math.max(margin[edge], tickLength + GAP + labels + titleRoom + GAP)

    // Also where a neighbour writes the values: the titles of a row stand as high
    if (isHorizontal) margin.right = Math.max(margin.right, OVERHANG)
    else margin.top = Math.max(margin.top, OVERHANG / 2)
  }

  override update(frame: PlotFrame): void {
    this.lines.visible = frame.polar === null
    this.text.visible = frame.polar === null
    if (frame.polar !== null) return

    const { edge, tickLength = 5, lineWidth = 1, color } = this.options
    const { left, right, top, bottom, pixelRatio } = frame
    const isHorizontal = this.isHorizontal()
    const view = this.readView(frame)
    const outwards = edge === 'bottom' || edge === 'right' ? 1 : -1
    const base = snapToPixel({ bottom, top, left, right }[edge], pixelRatio)
    const ticks = this.isShared(frame) ? NO_TICKS : this.readTicks(frame)
    const ends: number[] = []

    if (lineWidth > 0) ends.push(...(isHorizontal ? [left, base, right, base] : [base, top, base, bottom]))

    for (const value of tickLength > 0 ? ticks.values : []) {
      const at = snapToPixel(isHorizontal ? left + view.toFraction(value) * (right - left) : bottom - view.toFraction(value) * (bottom - top), pixelRatio)

      ends.push(...(isHorizontal ? [at, base, at, base + outwards * tickLength] : [base, at, base + outwards * tickLength, at]))
    }

    this.lines.drawPixelLines(ends, { width: lineWidth || 1, opacity: LINE_OPACITY, ...(color === undefined ? {} : { stroke: color }) }, frame)
    // An axis stands outside the area its plot's data is kept in
    this.lines.clip.set(0, 0, frame.width, frame.height)
    this.text.write(this.listTexts(frame, ticks, outwards), frame)
  }

  override dispose(): void {
    super.dispose()
    this.lines.dispose()
    this.text.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.view]
  }

  /** Longer labels can need a wider margin, which moves everything. */
  protected override invalidate = (): void => {
    this.host?.invalidate()
  }

  /** Whether the neighbour in a grid writes the same values, further out. */
  protected isShared(frame: PlotFrame): boolean {
    return frame.cell?.isShared(this.options.edge, this.readView(frame)) === true
  }

  /** The middle of the axis: of all of them together, for plots side by side in a grid, whose first one writes the title. */
  protected readTitlePlace(frame: PlotFrame): number | null {
    if (frame.cell !== null) return frame.cell.readTitlePlace(this.options.edge, this.readView(frame))

    return this.isHorizontal() ? (frame.left + frame.right) / 2 : (frame.top + frame.bottom) / 2
  }

  protected isHorizontal(): boolean {
    return this.options.edge === 'bottom' || this.options.edge === 'top'
  }

  protected readView(frame: PlotFrame): AxisView {
    return this.options.view ?? (this.isHorizontal() ? frame.x : frame.y)
  }

  protected readTicks(frame: PlotFrame): Ticks {
    const isHorizontal = this.isHorizontal()
    const length = isHorizontal ? frame.right - frame.left : frame.bottom - frame.top
    const ticks = readTicks(this.readView(frame), length, isHorizontal ? 'horizontal' : 'vertical', this.options.ticks)

    return this.options.format === undefined ? ticks : { values: ticks.values, format: this.options.format }
  }

  protected measureLabels(frame: PlotFrame): number {
    const { values, format } = this.readTicks(frame)
    const { size = 12, font = frame.font, weight } = this.options
    const atlas = readAtlas(frame.pixelRatio)
    let widest = 0

    for (const value of values) widest = Math.max(widest, atlas.measure(format(value), weight === undefined ? font : `${weight} ${font}`, size))

    return widest
  }

  protected listTexts(frame: PlotFrame, ticks: Ticks, outwards: 1 | -1): PlacedText[] {
    const { edge, title, size = 12, tickLength = 5, color, font, weight = 400 } = this.options
    const { left, right, top, bottom } = frame
    const view = this.readView(frame)
    const style = { size, weight, opacity: LABEL_OPACITY, ...(color === undefined ? {} : { color }), ...(font === undefined ? {} : { font }) }
    const titlePlace = title === undefined ? null : this.readTitlePlace(frame)
    const labelAt = { bottom, top, left, right }[edge] + outwards * (tickLength + GAP)

    if (this.isHorizontal()) {
      const baseline = edge === 'bottom' ? 'top' : 'alphabetic'
      const texts = ticks.values.map(value => ({
        ...style,
        text: ticks.format(value),
        x: left + view.toFraction(value) * (right - left),
        y: labelAt,
        baseline,
      })) satisfies PlacedText[]

      if (titlePlace === null) return texts

      return [...texts, { ...style, weight: 500, opacity: 1, text: title!, x: titlePlace, y: labelAt + outwards * (size + GAP), baseline }]
    }

    const align = edge === 'left' ? 'right' : 'left'
    const texts = ticks.values.map(value => ({
      ...style,
      text: ticks.format(value),
      x: labelAt,
      y: bottom - view.toFraction(value) * (bottom - top),
      align,
    })) satisfies PlacedText[]

    if (titlePlace === null) return texts

    const titleX = edge === 'left' ? size / 2 + 2 : frame.width - size / 2 - 2

    return [...texts, { ...style, weight: 500, opacity: 1, text: title!, x: titleX, y: titlePlace, angleDegrees: -90 }]
  }
}
