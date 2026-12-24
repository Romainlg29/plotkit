import { createSlices, type NumberList, type Slice } from '@plotkit/core'

import { BarMark } from './BarMark.js'
import { CompositeMark } from './CompositeMark.js'
import type { MarkOptions, PlotPlace } from './Mark.js'
import type { SampleColors } from './pointColors.js'
import { readList, type ReadableParts } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `PieMark`. */
export interface PieMarkOptions extends MarkOptions, MovingMarkOptions {
  /** One value per slice. Read once: pass another array after a change. */
  data: NumberList
  /** What each slice is called, for screen readers. Default: its number. */
  names?: readonly string[]
  /** A colour per slice. */
  fills?: SampleColors
  /** Room between two slices, in pixels. Default: 2. */
  gap?: number
  /** Rounds the corners of the slices, in pixels. Default: 0. */
  cornerRadius?: number
  /** Default: 1. */
  opacity?: number
}

/**
 * Parts of a whole, in a polar plot: x goes once around, from 0 to 1, and y from the centre, 0, to the rim, 1. The plot's
 * `projection` makes a ring or a half circle of it.
 *
 * @example
 * ```ts
 * import { PieMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ projection: { innerRadius: 0.6 }, interactive: false })
 * plot.add(new PieMark({ data: [45, 30, 25], fills: ['#257de0', '#f47230', '#00b894'], cornerRadius: 4 }))
 * ```
 */
export class PieMark extends CompositeMark<PieMarkOptions> {
  protected readonly bars = new BarMark({ data: { x: [], y: [] }, roundedCorners: 'all' })
  protected laidOut: { data: NumberList; slices: readonly Slice[] } | null = null

  constructor(options: PieMarkOptions) {
    super(options)
    this.compose(this.bars)
  }

  protected override get movingOptions(): MovingNames<PieMarkOptions> {
    return { data: 'numbers' }
  }

  protected override readEntry(name: keyof PieMarkOptions): number | NumberList | null {
    return name === 'data' ? 0 : null
  }

  /** Where each slice is, for its label. */
  get slices(): readonly Slice[] {
    const { data } = this.options

    if (this.laidOut?.data !== data) this.laidOut = { data, slices: createSlices(data) }

    return this.laidOut.slices
  }

  override findPart({ x, y }: PlotPlace): number | null {
    const index = y >= 0 && y <= 1 ? this.slices.findIndex(({ start, end }) => x >= start && x < end) : -1

    return index === -1 ? null : index
  }

  override readParts(): ReadableParts {
    const { data, names } = this.options
    const { slices } = this

    return readList(slices.length, index => {
      const { middle, fraction } = slices[index]!

      return {
        x: middle,
        y: 0.5,
        name: names?.[index] ?? String(index + 1),
        values: [{ value: data[index]! }, { value: `${Math.round(fraction * 1000) / 10}%` }],
      }
    })
  }

  protected override optionsChanged(): void {
    const { data, fills, gap = 2, cornerRadius = 0, opacity = 1 } = this.options

    if (this.laidOut?.data !== data) {
      const { slices } = this

      this.bars.setOptions({
        data: { x: slices.map(({ middle }) => middle), y: slices.map(() => 1) },
        barWidth: slices.map(({ fraction }) => fraction),
      })
    }

    this.bars.setOptions({ ...({ fills } as { fills?: SampleColors }), gap, cornerRadius, opacity })
  }

  override readExtent(): { x: readonly [number, number]; y: readonly [number, number]; yPadding: number } {
    return { x: [0, 1], y: [0, 1], yPadding: 0 }
  }
}
