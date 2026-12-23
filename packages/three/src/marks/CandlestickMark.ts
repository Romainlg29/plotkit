import type { NumberList } from '@plotkit/core'

import { BarMark } from './BarMark.js'
import { CompositeMark } from './CompositeMark.js'
import type { ViewedMarkOptions } from './Mark.js'
import { type SegmentData, SegmentMark } from './SegmentMark.js'
import { type ReadableParts, readSamples } from './readableParts.js'

/** Prices over some periods, a list for each kind. */
export interface CandlestickData {
  /** The middle of each period. */
  readonly x: NumberList
  readonly open: NumberList
  readonly high: NumberList
  readonly low: NumberList
  readonly close: NumberList
}

/** The options of a `CandlestickMark`. */
export interface CandlestickMarkOptions extends ViewedMarkOptions {
  /** Read once: pass another object after a change. */
  data: CandlestickData
  /** How wide a candle is, in x values. Default: 0.8 of the smallest step between two. */
  candleWidth?: number
  /** The colour of a period that closed higher than it opened, or level. Default: green. */
  rising?: string
  /** Default: red. */
  falling?: string
  /** The width of the lines to the high and the low, in pixels. Default: 1. */
  wickWidth?: number
}

const RISING = '#16a34a'
const FALLING = '#dc2626'

/**
 * Prices as candles: a body from open to close, on a line from low to high.
 *
 * @example
 * ```ts
 * import { CandlestickMark, Plot } from '@plotkit/three'
 * const data = { x: [0, 1, 2], open: [10, 12, 11], high: [13, 14, 12], low: [9, 10, 8], close: [12, 11, 9] }
 * const plot = new Plot().add(new CandlestickMark({ data }))
 * ```
 */
export class CandlestickMark extends CompositeMark<CandlestickMarkOptions> {
  protected readonly wicks: readonly [rising: SegmentMark, falling: SegmentMark]
  protected readonly bodies: BarMark
  protected splitFor: CandlestickData | null = null

  constructor(options: CandlestickMarkOptions) {
    super(options)
    const { x, open, close } = options.data

    this.wicks = [new SegmentMark({ data: { x: [], y: [] } }), new SegmentMark({ data: { x: [], y: [] } })]
    // A period that closes where it opened still shows as a line
    this.bodies = new BarMark({ data: { x, y: close }, base: open, minimumLength: 1 })
    this.compose(...this.wicks, this.bodies)
  }

  override readParts(): ReadableParts {
    const { open, high, low } = this.options.data

    return readSamples(this.bodies.series, (i, x, close) => ({
      x,
      y: close,
      values: [
        { name: 'open', value: open[i]! },
        { name: 'high', value: high[i]! },
        { name: 'low', value: low[i]! },
        { name: 'close', value: close },
      ],
    }))
  }

  protected override optionsChanged(): void {
    const { data, candleWidth, rising = RISING, falling = FALLING, wickWidth = 1, x, y } = this.options
    const [risingWicks, fallingWicks] = this.wicks
    const views = { x, y } as ViewedMarkOptions
    const fills = Array.from(data.close, (close, i) => (close >= data.open[i]! ? rising : falling))

    if (data !== this.splitFor) {
      this.splitFor = data
      risingWicks.setOptions({ data: pickWicks(data, true) })
      fallingWicks.setOptions({ data: pickWicks(data, false) })
      this.bodies.setOptions({ data: { x: data.x, y: data.close }, base: data.open })
    }

    risingWicks.setOptions({ ...views, stroke: rising, width: wickWidth })
    fallingWicks.setOptions({ ...views, stroke: falling, width: wickWidth })
    this.bodies.setOptions({ ...views, fills, ...({ barWidth: candleWidth } as { barWidth?: number }) })
  }
}

/** The lines of the periods that rose, or of the others: one colour is one draw. */
const pickWicks = ({ x, open, high, low, close }: CandlestickData, isRising: boolean): SegmentData => {
  const places: number[] = []
  const lows: number[] = []
  const highs: number[] = []

  for (let i = 0; i < x.length; i++) {
    if (close[i]! >= open[i]! !== isRising) continue

    places.push(x[i]!)
    lows.push(low[i]!)
    highs.push(high[i]!)
  }

  return { x: places, y: lows, toY: highs }
}
