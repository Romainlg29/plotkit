import type { NumberList } from '@plotkit/core'

import { CompositeMark } from './CompositeMark.js'
import type { ViewedMarkOptions } from './Mark.js'
import { ScatterMark } from './ScatterMark.js'
import { SegmentMark } from './SegmentMark.js'
import { type ReadableParts, readSamples } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of an `ErrorBarMark`. */
export interface ErrorBarMarkOptions extends ViewedMarkOptions, MovingMarkOptions {
  /** Where each bar stands, and from which y to which it goes. */
  data: { readonly x: NumberList; readonly low: NumberList; readonly high: NumberList }
  /** Any CSS colour. Default: the plot's ink. */
  stroke?: string
  /** In pixels. Default: 1.5. */
  width?: number
  /** How wide the ends are, in pixels; 0 leaves them out. Default: 8. */
  capWidth?: number
  /** Default: 1. */
  opacity?: number
}

/**
 * How far each value may be off: a line from a low to a high, with a cap at both ends that keeps its size at any zoom.
 *
 * @example
 * ```ts
 * import { ErrorBarMark, Plot, ScatterMark } from '@plotkit/three'
 * const x = [1, 2, 3]
 * const plot = new Plot({ x: [0, 4], y: [0, 10] })
 * plot.add(new ErrorBarMark({ data: { x, low: [2, 5, 4], high: [4, 9, 7] } }), new ScatterMark({ data: { x, y: [3, 7, 5] } }))
 * ```
 */
export class ErrorBarMark extends CompositeMark<ErrorBarMarkOptions> {
  protected readonly stems: SegmentMark
  protected readonly lows: ScatterMark
  protected readonly highs: ScatterMark

  constructor(options: ErrorBarMarkOptions) {
    super(options)
    const { x, low, high } = options.data

    this.stems = new SegmentMark({ data: { x, y: low, toY: high } })
    this.lows = new ScatterMark({ data: { x, y: low }, symbol: 'dash' })
    this.highs = new ScatterMark({ data: { x, y: high }, symbol: 'dash' })
    this.compose(this.stems, this.lows, this.highs)
  }

  protected override get movingOptions(): MovingNames<ErrorBarMarkOptions> {
    return { data: 'columns' }
  }

  override readParts(): ReadableParts {
    const { low } = this.options.data

    return readSamples(this.highs.series, (i, x, high) => ({
      x,
      y: high,
      values: [
        { name: 'low', value: low[i]! },
        { name: 'high', value: high },
      ],
    }))
  }

  protected override optionsChanged(): void {
    const { data, stroke, width = 1.5, capWidth = 8, opacity = 1, xView, yView } = this.options
    const views = { xView, yView } as ViewedMarkOptions
    const cap = { ...views, opacity, radius: capWidth / 2, ...({ fill: stroke } as { fill?: string }) }
    const segments = { x: data.x, y: data.low, toY: data.high }

    this.stems.setOptions({ ...views, data: segments, opacity, width, ...({ stroke } as { stroke?: string }) })
    this.lows.setOptions({ ...cap, data: { x: data.x, y: data.low } })
    this.highs.setOptions({ ...cap, data: { x: data.x, y: data.high } })
    this.lows.visible = capWidth > 0
    this.highs.visible = capWidth > 0
  }
}
