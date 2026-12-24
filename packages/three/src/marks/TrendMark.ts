import {
  type Domain,
  fitTrend,
  linearScale,
  type SampleData,
  type SampleSeries,
  type Scale,
  toSampleSeries,
  type Trend,
  type TrendOptions,
} from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { AreaMark } from './AreaMark.js'
import { CompositeMark } from './CompositeMark.js'
import { LineMark } from './LineMark.js'
import type { MarkExtent, MarkScales, Subscribable, ViewedMarkOptions } from './Mark.js'
import type { MarkSwatch } from './markColors.js'
import type { ReadableParts } from './readableParts.js'
import type { StrokeStyle } from './StrokeMesh.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `TrendMark`. */
export interface TrendMarkOptions extends ViewedMarkOptions, StrokeStyle, TrendOptions, MovingMarkOptions {
  /** The samples to fit, in any order: those of the scatter it goes with. */
  data: SampleData
  /** Shades where the true trend lies with this confidence, such as 0.95. Default: no shade. */
  confidence?: number
  /** From where to where it is drawn; past the samples it predicts. Default: from the first sample to the last. */
  xRange?: Domain
  /** The colour of the shade. Default: `stroke`. */
  fill?: string
  /** How strong the shade is. Default: 0.18. */
  fillOpacity?: number
}

/** Points along a curved trend: more would not show. */
const CURVE_POINTS = 256

/** A trend, and what it was worked out from. */
interface FittedTrend {
  readonly sources: readonly unknown[]
  readonly trend: Trend | null
  readonly x: Float64Array
  readonly y: Float64Array
  readonly low: Float64Array
  readonly high: Float64Array
}

/**
 * The trend of some samples: a straight line, a curve with a formula, or one that follows them. `trend` has its numbers, for a label. It is
 * fitted again whenever the samples change, which takes a few milliseconds for a million.
 *
 * @example
 * ```ts
 * import { AxesMark, Plot, ScatterMark, TrendMark } from '@plotkit/three'
 * const data = { x: [1, 2, 3, 4, 5], y: [2.1, 3.9, 6.2, 7.8, 10.4] }
 * const trend = new TrendMark({ data, stroke: 'tomato', confidence: 0.95, xRange: [0, 8] })
 * const plot = new Plot().add(new AxesMark(), new ScatterMark({ data }), trend)
 * console.log(`y = ${trend.trend?.coefficients.join(' + x * ')}, R² ${trend.trend?.rSquared}`)
 * ```
 */
export class TrendMark extends CompositeMark<TrendMarkOptions> {
  protected readonly shade = new AreaMark({ data: { x: [], y: [] }, base: [] })
  protected readonly line = new LineMark({ data: { x: [], y: [] } })
  protected fitted: FittedTrend | null = null

  constructor(options: TrendMarkOptions) {
    super(options)
    this.compose(this.shade, this.line)
  }

  protected override get movingOptions(): MovingNames<TrendMarkOptions> {
    return { data: 'samples' }
  }

  /** Its formula, how well it fits and what it predicts; null with too few samples. */
  get trend(): Trend | null {
    return this.fit().trend
  }

  override get swatch(): MarkSwatch {
    return { shape: 'line', color: this.options.stroke }
  }

  override readExtent(scales?: MarkScales): MarkExtent | null {
    this.fit(scales?.x)

    return super.readExtent(scales)
  }

  override readParts(): ReadableParts {
    this.fit()

    return this.line.readParts()
  }

  override update(frame: PlotFrame): void {
    this.fit((this.options.xView ?? frame.x).scale)
    super.update(frame)
  }

  protected get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series]
  }

  protected override optionsChanged(): void {
    const { stroke, width = 2, opacity, dash, dashOffset, fill = stroke, fillOpacity = 0.18, confidence, xView, yView } = this.options
    const views = { xView, yView } as ViewedMarkOptions

    this.line.setOptions({ ...views, width, ...({ stroke, opacity, dash, dashOffset } as StrokeStyle) })
    this.shade.setOptions({ ...views, ...({ fill } as { fill?: string }), opacity: fillOpacity })
    this.shade.visible = confidence !== undefined
  }

  /** Works the trend out when the samples, the way to fit them or the scale changed. */
  protected fit(xScale: Scale = this.options.xView?.scale ?? (this.fitted?.sources[0] as Scale | undefined) ?? linearScale): FittedTrend {
    const { series } = this
    const { method = 'linear', degree, span, confidence, xRange = series.readXRange() ?? [0, 0] } = this.options
    const sources = [xScale, series, series.length, series.endIndex, series.version, method, degree, span, confidence, ...xRange]

    if (this.fitted !== null && sources.every((source, i) => source === this.fitted!.sources[i])) return this.fitted

    const trend = fitTrend(series, { method, ...({ degree, span, confidence } as TrendOptions) })
    const count = trend === null ? 0 : CURVE_POINTS
    const [x, y, low, high] = [0, 1, 2, 3].map(() => new Float64Array(count)) as [Float64Array, Float64Array, Float64Array, Float64Array]
    const [from, to] = [xScale.forward(xRange[0]), xScale.forward(xRange[1])]

    for (let i = 0; i < count; i++) {
      x[i] = xScale.inverse(from + ((to - from) * i) / (count - 1))
      y[i] = trend!.predict(x[i]!)
      if (confidence !== undefined) [low[i], high[i]] = trend!.predictRange(x[i]!) as [number, number]
    }

    this.fitted = { sources, trend, x, y, low, high }
    this.isUpdating = true
    this.line.setOptions({ data: { x, y } })
    this.shade.setOptions(confidence === undefined ? { data: { x: [], y: [] }, base: [] } : { data: { x, y: high }, base: low })
    this.isUpdating = false

    return this.fitted
  }
}
