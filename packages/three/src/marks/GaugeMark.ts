import type { Domain, NumberList } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { TextMesh, type TextStyle } from '../text/TextMesh.js'
import { BarMark } from './BarMark.js'
import { CompositeMark } from './CompositeMark.js'
import type { MarkExtent, MarkOptions, PlotPlace } from './Mark.js'
import { readList, type ReadableParts } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `GaugeMark`. */
export interface GaugeMarkOptions extends MarkOptions, MovingMarkOptions {
  /** One value, or one per ring, from the outside in. */
  data: number | NumberList
  /** What each value is, for screen readers. Default: the number of its ring, where there are several. */
  names?: readonly string[]
  /** The values at the start of a ring and at its end. Default: 0 and 100. */
  range?: Domain
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** A colour per ring, in place of `fill`. */
  fills?: readonly string[]
  /** What is behind the values. Default: `fill` or the ring's own, faint. */
  track?: string
  /** Default: 0.15. */
  trackOpacity?: number
  /** Room between two rings, in pixels. Default: 4. */
  gap?: number
  /** In pixels. Default: round ends. */
  cornerRadius?: number
  /** A text in the middle, such as the value. Default: none. */
  text?: string
  /** Its style, and how far to move it from the middle, right and down, in pixels. Default: 28 pixels high, in bold. */
  textStyle?: TextStyle & { readonly offset?: readonly [right: number, down: number] }
}

/** More than half of any ring. */
const ROUND = 1000

/**
 * How far along a value is: a part of a ring in a polar plot, or several of them, and a bar in a plot without a projection. The
 * projection says where the ring starts, how far it goes and how thick it is.
 *
 * @example
 * ```ts
 * import { GaugeMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ projection: { startDegrees: -120, sweepDegrees: 240, innerRadius: 0.8 }, interactive: false })
 * plot.add(new GaugeMark({ data: 72, fill: '#00a884', text: '72%' }))
 * ```
 */
export class GaugeMark extends CompositeMark<GaugeMarkOptions> {
  protected readonly tracks = new BarMark({ data: { x: [], y: [] }, direction: 'across', roundedCorners: 'all' })
  protected readonly bars = new BarMark({ data: { x: [], y: [] }, direction: 'across', roundedCorners: 'all' })
  protected readonly texts = new TextMesh()

  constructor(options: GaugeMarkOptions) {
    super(options)
    this.compose(this.tracks, this.bars)
    this.add(this.texts)
  }

  protected override get movingOptions(): MovingNames<GaugeMarkOptions> {
    return { data: 'numbers' }
  }

  protected override readEntry(name: keyof GaugeMarkOptions): number | NumberList | null {
    return name === 'data' ? (this.options.range?.[0] ?? 0) : null
  }

  override readExtent(): MarkExtent {
    return { x: this.options.range ?? [0, 100], y: [-0.5, this.readValues().length - 0.5], xPadding: 0, yPadding: 0 }
  }

  override findPart({ y }: PlotPlace): number | null {
    const { length } = this.readValues()
    const index = length - 1 - Math.round(y)

    return index >= 0 && index < length ? index : null
  }

  override update(frame: PlotFrame): void {
    const { text = '', textStyle } = this.options
    const { polar } = frame
    const { offset: [right, down] = [0, 0], ...style } = textStyle ?? {}
    const x = polar?.centerX ?? (frame.left + frame.right) / 2
    const y = polar?.centerY ?? (frame.top + frame.bottom) / 2

    super.update(frame)
    this.texts.write(text === '' ? [] : [{ size: 28, weight: 700, ...style, text, x: x + right, y: y + down }], frame)
  }

  override dispose(): void {
    super.dispose()
    this.texts.dispose()
  }

  override readParts(): ReadableParts {
    const { range: [low, high] = [0, 100], names } = this.options
    const values = this.readValues()

    return readList(values.length, index => {
      const value = values[index]!

      return {
        x: Math.min(high, Math.max(low, value)),
        y: values.length - 1 - index,
        values: [{ value }],
        name: names?.[index] ?? (values.length > 1 ? String(index + 1) : ''),
      }
    })
  }

  protected readValues(): readonly number[] {
    const { data } = this.options

    return typeof data === 'number' ? [data] : Array.from(data)
  }

  protected override optionsChanged(): void {
    const { range: [low, high] = [0, 100], fill, fills, track, trackOpacity = 0.15, gap = 4, cornerRadius = ROUND } = this.options
    const values = this.readValues()
    // The first is the outermost
    const places = values.map((_value, i) => values.length - 1 - i)
    const shared = { base: low, barWidth: 1, gap, cornerRadius }
    const colors = { fill, fills } as { fill?: string; fills?: readonly string[] }

    this.tracks.setOptions({
      ...shared,
      ...(track === undefined ? colors : ({ fill: track, fills: undefined } as unknown as { fill: string })),
      data: { x: places, y: values.map(() => high) },
      opacity: trackOpacity,
    })
    this.bars.setOptions({ ...shared, ...colors, data: { x: places, y: values.map(value => Math.min(high, Math.max(low, value))) } })
  }
}
