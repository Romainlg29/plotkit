import { accumulate, type NumberList } from '@plotkit/core'

import { BarMark } from './BarMark.js'
import { CompositeMark } from './CompositeMark.js'
import { LabelMark } from './LabelMark.js'
import type { MarkOptions, PlotPlace } from './Mark.js'
import { SegmentMark } from './SegmentMark.js'
import { type ReadableParts, readSamples } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `WaterfallMark`. */
export interface WaterfallMarkOptions extends MarkOptions, MovingMarkOptions {
  /** How much each step adds or takes away. Read once: pass another array after a change. */
  data: NumberList
  /** The numbers of the bars that show the whole so far, from 0; their own values are not read. Default: none. */
  totals?: readonly number[]
  /** The colour of what adds. Default: a green. */
  rising?: string
  /** The colour of what takes away. Default: an orange. */
  falling?: string
  /** The colour of the totals. Default: a blue. */
  total?: string
  /** In x values. Default: 0.7. */
  barWidth?: number
  /** In pixels. Default: 3. */
  cornerRadius?: number
  /** The colour of the lines from a bar to the next. Default: the plot's ink, faint. */
  stroke?: string
  /** What is written over each bar: its value, or the whole so far for a total. Default: nothing. */
  format?: (value: number, index: number) => string
}

/**
 * What makes a total go from one value to another: each bar starts where the last one ended.
 *
 * @example
 * ```ts
 * import { AxesMark, Plot, WaterfallMark } from '@plotkit/three'
 * const plot = new Plot({ x: ['Start', 'Sales', 'Rent', 'End'] })
 * plot.add(new AxesMark({ grid: 'y' }), new WaterfallMark({ data: [120, 85, -40, 0], totals: [0, 3] }))
 * ```
 */
export class WaterfallMark extends CompositeMark<WaterfallMarkOptions> {
  protected readonly lines = new SegmentMark({ data: { x: [], y: [] } })
  protected readonly bars = new BarMark({ data: [], roundedCorners: 'all' })
  protected readonly values = new LabelMark({ labels: [] })

  constructor(options: WaterfallMarkOptions) {
    super(options)
    this.compose(this.lines, this.bars, this.values)
  }

  protected override get movingOptions(): MovingNames<WaterfallMarkOptions> {
    return { data: 'numbers' }
  }

  protected override readEntry(name: keyof WaterfallMarkOptions): number | NumberList | null {
    return name === 'data' ? 0 : null
  }

  override findPart(place: PlotPlace): number | null {
    return this.bars.findPart(place)
  }

  override readParts(): ReadableParts {
    const { data, totals = [], format } = this.options

    return readSamples(this.bars.series, (i, x, end) => {
      const value = totals.includes(i) ? end : data[i]!

      return { x, y: end, values: [{ value: format?.(value, i) ?? value }] }
    })
  }

  protected override optionsChanged(): void {
    const { data, totals = [], rising = '#00a884', falling = '#f47230', total = '#257de0', barWidth = 0.7, cornerRadius = 3, stroke, format } = this.options
    const isTotal = new Set(totals)
    // A total in the first place is where it starts
    const later = totals.filter(index => index > 0)
    const { base, ends } = accumulate(data, later)
    const { data: written } = this.wantedOptions
    const writtenEnds = written === data ? ends : accumulate(written, later).ends
    const steps = Array.from(ends.subarray(1), (_end, i) => i)
    const readFill = (value: number, i: number): string => {
      if (isTotal.has(i)) return total

      return value < 0 ? falling : rising
    }

    this.lines.setOptions({
      data: { x: steps.map(i => i + barWidth / 2), toX: steps.map(i => i + 1 - barWidth / 2), y: ends.subarray(0, -1) },
      ...({ stroke } as { stroke?: string }),
      width: 1,
      opacity: stroke === undefined ? 0.4 : 1,
    })
    this.bars.setOptions({ data: ends, base, barWidth, cornerRadius, fills: Array.from(data, readFill) })
    this.values.setOptions({
      labels:
        format === undefined
          ? []
          : Array.from(written, (value, i) => ({
              text: format(isTotal.has(i) ? writtenEnds[i]! : value, i),
              x: i,
              y: Math.max(base[i]!, ends[i]!),
              offset: [0, -10] as const,
            })),
    })
  }
}
