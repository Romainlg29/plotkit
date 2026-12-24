import { type NumberList, SampleGroups, SampleSeries } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { BarMark, findSmallestStep } from './BarMark.js'
import { CompositeMark } from './CompositeMark.js'
import type { MarkExtent, ViewedMarkOptions, PlotPlace } from './Mark.js'
import type { MarkSwatch } from './markColors.js'
import { type SegmentData, SegmentMark } from './SegmentMark.js'
import { type ReadableParts, readSamples } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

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
export interface CandlestickMarkOptions extends ViewedMarkOptions, MovingMarkOptions {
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
  /**
   * Candles nearer to each other than this many pixels are drawn as one for all of their periods, as if the prices came in longer ones.
   * 0 draws each. Default: 2.
   */
  mergeBelow?: number
}

const RISING = '#16a34a'
const FALLING = '#dc2626'

/**
 * Prices as candles: a body from open to close, on a line from low to high. Zoomed out, a candle stands for several periods.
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
  protected readonly groups = new SampleGroups()
  protected highs = new SampleSeries({ y: [] })
  protected lows = new SampleSeries({ y: [] })
  protected usualWidth = 1
  protected readFrom: CandlestickData | null = null
  protected isStale = true

  constructor(options: CandlestickMarkOptions) {
    super(options)
    const { x, open, close } = options.data

    this.wicks = [new SegmentMark({ data: { x: [], y: [] } }), new SegmentMark({ data: { x: [], y: [] } })]
    // A period that closes where it opened still shows as a line
    this.bodies = new BarMark({ data: { x, y: close }, base: open, minimumLength: 1, mergeBelow: 0 })
    this.compose(...this.wicks, this.bodies)
  }

  protected override get movingOptions(): MovingNames<CandlestickMarkOptions> {
    return { data: 'columns' }
  }

  override get swatch(): MarkSwatch {
    const { rising = RISING, falling = FALLING } = this.options

    return { shape: 'box', color: `linear-gradient(90deg, ${rising} 50%, ${falling} 50%)` }
  }

  override readParts(): ReadableParts {
    const { open, low, close } = this.options.data

    return readSamples(this.highs, (i, x, high) => ({
      x,
      y: close[i]!,
      values: [
        { name: 'open', value: open[i]! },
        { name: 'high', value: high },
        { name: 'low', value: low[i]! },
        { name: 'close', value: close[i]! },
      ],
    }))
  }

  override readExtent(): MarkExtent {
    const { highs, lows } = this
    const [low, high] = [lows.readYRange(), highs.readYRange()]
    const places = highs.readXRange()
    const half = this.candleWidth / 2

    return { x: places === null ? null : [places[0] - half, places[1] + half], y: low === null || high === null ? null : [low[0], high[1]] }
  }

  /** The candle at a point, wick and all. Of several drawn as one, the period right there. */
  override findPart({ x, y }: PlotPlace): number | null {
    const { highs, lows, candleWidth } = this
    const index = highs.findNearest(x)

    if (index === null || !this.groups.selectAround(index) || Math.abs(highs.getX(index) - x) > Math.max(candleWidth, this.usualWidth * 1.25) / 2) return null

    const { highest } = this.groups
    const lowest = this.groups.findLowest(lows)

    return highest >= 0 && lowest >= 0 && y >= lows.getY(lowest) && y <= highs.getY(highest) ? index : null
  }

  override update(frame: PlotFrame): void {
    const { xView: view = frame.x, mergeBelow = 2 } = this.options
    const areOther = this.groups.update({ series: this.highs, view, length: frame.right - frame.left, mergeBelow })

    if (areOther || this.isStale) {
      this.isStale = false
      this.isUpdating = true
      this.setParts(this.pickCandles())
      this.isUpdating = false
    }

    super.update(frame)
  }

  protected override optionsChanged(): void {
    const { data } = this.options

    this.isStale = true
    if (data === this.readFrom) return

    this.readFrom = data
    this.highs = new SampleSeries({ x: data.x, y: data.high })
    this.lows = new SampleSeries({ x: data.x, y: data.low })
    this.usualWidth = findSmallestStep(this.highs) * 0.8
  }

  protected get candleWidth(): number {
    return this.options.candleWidth ?? this.usualWidth
  }

  /** The candles that show, each of one period or of several: from the first's open to the last's close, over all they reached. */
  protected pickCandles(): CandlestickData {
    const { groups, lows } = this
    const { x, open, high, low, close } = this.options.data

    if (groups.size === 1 && groups.count === x.length) return this.options.data

    const picked = { x: [] as number[], open: [] as number[], high: [] as number[], low: [] as number[], close: [] as number[] }

    for (let group = 0; group < groups.count; group++) {
      groups.select(group)
      const { first, last, highest } = groups
      const lowest = groups.findLowest(lows)

      picked.x.push(x[(first + last) >> 1]!)
      picked.open.push(open[first]!)
      picked.high.push(highest < 0 ? Number.NaN : high[highest]!)
      picked.low.push(lowest < 0 ? Number.NaN : low[lowest]!)
      picked.close.push(close[last]!)
    }

    return picked
  }

  protected setParts(data: CandlestickData): void {
    const { rising = RISING, falling = FALLING, wickWidth = 1, xView, yView } = this.options
    const [risingWicks, fallingWicks] = this.wicks
    const views = { xView, yView } as ViewedMarkOptions

    risingWicks.setOptions({ ...views, data: pickWicks(data, true), stroke: rising, width: wickWidth })
    fallingWicks.setOptions({ ...views, data: pickWicks(data, false), stroke: falling, width: wickWidth })
    this.bodies.setOptions({
      ...views,
      data: { x: data.x, y: data.close },
      base: data.open,
      fills: Array.from(data.close, (close, i) => (close >= data.open[i]! ? rising : falling)),
      barWidth: this.candleWidth * this.groups.size,
    })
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
