import type { AxisView } from './AxisView.js'
import type { EnvelopeLevel } from './EnvelopePyramid.js'
import type { SampleSeries } from './SampleSeries.js'
import type { Scale } from './scale.js'

/** How much is kept ready on each side of the view, as a fraction of it: a pan needs no new points until it is used up. */
const MARGIN = 0.5
/** A view this many times narrower than the points kept needs them again, closer to its own middle: 32-bit floats run out. */
const LARGEST_COVERAGE = 16
/** The same for how many views away from its middle the points were written. */
const LARGEST_OFFSET = 256
/** With this many times fewer samples around the view than in the series, writing those alone beats moving every origin. */
const FEWEST_AROUND = 16

/**
 * The points of a series that a view needs: those around it, two per bucket when there are more samples than pixels. They
 * are written as 32-bit positions around an origin near the view, so that a date or a deep zoom keeps its precision on the
 * GPU. `update` writes them again only when the view leaves them.
 *
 * @example
 * ```ts
 * import { AxisView, SampleSeries, SeriesWindow } from '@plotkit/core'
 * const series = new SampleSeries({ y: new Float32Array(1e6) })
 * const window = new SeriesWindow()
 * window.update({ series, x: new AxisView({ domain: [0, 1e6] }), y: new AxisView({ domain: [-1, 1] }), pixels: 800 })
 * console.log(window.count) // a few thousand points, in window.points
 * ```
 */
export class SeriesWindow {
  /** x and y of each point, less the origins. A NaN y breaks the line. */
  points = new Float32Array(256)
  count = 0
  originX = 0
  originY = 0
  /** Grows each time the points are written. */
  version = 0
  /** The samples that the last `update` wrote, by number, the second not included. All of them, except with `keepsPlaces`. */
  writtenFrom = 0
  writtenTo = 0
  protected series: SampleSeries | null = null
  protected seriesVersion = -1
  protected seriesRewrites = -1
  protected hasPlaces = false
  protected isPartial = false
  protected xScale: Scale | null = null
  protected yScale: Scale | null = null
  protected level: EnvelopeLevel | null = null
  protected coverageStart = 0
  protected coverageEnd = 0

  /** Makes the points fit the views. Returns whether any were written. @hot */
  update(request: SeriesWindowRequest): boolean {
    const { series, x, keepsPlaces = false } = request
    const low = Math.min(x.startPosition, x.endPosition)
    const high = Math.max(x.startPosition, x.endPosition)
    const reduces = series.sorted && request.keepsAll !== true && !keepsPlaces
    const level = reduces ? this.selectLevel(request, low, high) : null

    if (this.isPlacedFor(request) && level === this.level && this.covers(low, high, reduces || this.isPartial)) {
      if (series.version === this.seriesVersion) return false

      if (keepsPlaces && !this.isPartial) {
        this.fillPlaces(series, Math.max(series.firstIndex, this.writtenTo))

        return true
      }
    }

    this.place(request, low, high)
    this.level = level
    if (keepsPlaces) this.fillAround(series, request.keepsAll === true)
    else this.fill(series, reduces)

    return true
  }

  /** The buckets to draw between two positions, or null when the samples there are few enough. @hot */
  protected selectLevel({ series, x, pixels }: SeriesWindowRequest, low: number, high: number): EnvelopeLevel | null {
    const from = Math.max(series.firstIndex, series.findIndexAt(x.scale.inverse(low)) - 1)
    const to = Math.min(series.endIndex, series.findIndexAt(x.scale.inverse(high)) + 1)

    return series.readPyramid()?.levelFor((to - from) / Math.max(1, pixels)) ?? null
  }

  /** Whether the points already written are places of this series, on these scales and near enough in y. @hot */
  protected isPlacedFor(request: SeriesWindowRequest): boolean {
    const { series, x, y, keepsPlaces = false } = request

    return (
      series === this.series &&
      series.rewrites === this.seriesRewrites &&
      keepsPlaces === this.hasPlaces &&
      !(this.isPartial && request.keepsAll === true) &&
      x.scale === this.xScale &&
      y.scale === this.yScale &&
      Math.abs((y.startPosition + y.endPosition) / 2 - this.originY) <= Math.abs(y.endPosition - y.startPosition) * LARGEST_OFFSET
    )
  }

  /** Chooses the origins, and what the points are to cover. @hot */
  protected place({ series, x, y, keepsPlaces = false }: SeriesWindowRequest, low: number, high: number): void {
    this.series = series
    this.seriesRewrites = series.rewrites
    this.hasPlaces = keepsPlaces
    this.xScale = x.scale
    this.yScale = y.scale
    this.coverageStart = low - (high - low) * MARGIN
    this.coverageEnd = high + (high - low) * MARGIN
    this.originX = (low + high) / 2
    this.originY = (y.startPosition + y.endPosition) / 2
  }

  /** The numbers of the samples that have a place and are still in the series, the second not included. */
  get drawnRange(): readonly [from: number, to: number] {
    const first = this.series?.firstIndex ?? 0

    return [this.isPartial ? Math.max(first, this.writtenFrom) : first, this.writtenTo]
  }

  /** The place in `points` of a sample from `writtenFrom` to `writtenTo`, when written with `keepsPlaces`. */
  getPlace(index: number): number {
    return this.isPartial ? index - this.writtenFrom : this.series!.getSlot(index)
  }

  /** Writes every sample in its slot, or in order only those around a view much narrower than the series. @hot */
  protected fillAround(series: SampleSeries, keepsAll: boolean): void {
    const xScale = this.xScale!
    const yScale = this.yScale!

    this.isPartial = false
    if (series.sorted && !keepsAll) {
      const from = Math.max(series.firstIndex, series.findIndexAt(xScale.inverse(this.coverageStart)) - 1)
      const to = Math.min(series.endIndex, series.findIndexAt(xScale.inverse(this.coverageEnd)) + 1)

      this.isPartial = (to - from) * FEWEST_AROUND <= series.length
      if (this.isPartial) {
        this.count = 0
        this.reserve(to - from)
        for (let index = from; index < to; index++) this.writeSample(series, index, xScale, yScale)

        this.finish(series, from, to)

        return
      }
    }

    this.fillPlaces(series, series.firstIndex)
  }

  /** Writes the samples from number `from` on, each in its own slot. @hot */
  protected fillPlaces(series: SampleSeries, from: number): void {
    const { originX, originY } = this
    const xScale = this.xScale!
    const yScale = this.yScale!

    // A stream's whole room at once: growing would lose the points already there
    this.reserve(series.capacity ?? series.length)
    const { points } = this

    for (let index = from; index < series.endIndex; index++) {
      const offset = series.getSlot(index) * 2

      points[offset] = xScale.forward(series.getX(index)) - originX
      points[offset + 1] = yScale.forward(series.getY(index)) - originY
    }

    this.count = series.length
    this.finish(series, from, series.endIndex)
  }

  protected finish(series: SampleSeries, from: number, to: number): void {
    this.writtenFrom = from
    this.writtenTo = to
    this.seriesVersion = series.version
    this.version++
  }

  protected covers(low: number, high: number, reduces: boolean): boolean {
    const span = high - low

    if (!reduces) return Math.abs((low + high) / 2 - this.originX) <= span * LARGEST_OFFSET

    return low >= this.coverageStart && high <= this.coverageEnd && this.coverageEnd - this.coverageStart <= span * LARGEST_COVERAGE
  }

  /** @hot */
  protected fill(series: SampleSeries, reduces: boolean): void {
    const xScale = this.xScale!
    const yScale = this.yScale!

    this.count = 0
    this.finish(series, series.firstIndex, series.endIndex)
    if (!reduces) {
      this.reserve(series.length)
      for (let index = series.firstIndex; index < series.endIndex; index++) this.writeSample(series, index, xScale, yScale)

      return
    }

    // One sample past each edge, so that the line runs out of view
    const from = Math.max(series.firstIndex, series.findIndexAt(xScale.inverse(this.coverageStart)) - 1)
    const to = Math.min(series.endIndex, series.findIndexAt(xScale.inverse(this.coverageEnd)) + 1)

    if (this.level === null) {
      this.reserve(to - from)
      for (let index = from; index < to; index++) this.writeSample(series, index, xScale, yScale)
    } else this.fillFromLevel(series, this.level, from, to)

    this.cutEdges()
  }

  /** @hot */
  protected fillFromLevel(series: SampleSeries, level: EnvelopeLevel, from: number, to: number): void {
    const xScale = this.xScale!
    const yScale = this.yScale!
    const lastBucket = (to - 1) >> level.shift

    this.reserve(((to - from) >> level.shift) * 2 + 4)
    for (let bucket = from >> level.shift; bucket <= lastBucket; bucket++) {
      const lowest = level.lowest[bucket & level.mask]!
      const highest = level.highest[bucket & level.mask]!

      if (lowest < 0) {
        // Nothing but gaps: any of its samples breaks the line
        this.writeSample(series, Math.max(from, bucket << level.shift), xScale, yScale)
        continue
      }

      // A stream's oldest bucket shares its place with the newest, narrower than a pixel at the edge: left out once overwritten
      if (lowest >> level.shift !== bucket) continue

      const first = Math.min(lowest, highest)
      const second = Math.max(lowest, highest)

      if (first >= series.firstIndex) this.writeSample(series, first, xScale, yScale)

      if (second !== first && second >= series.firstIndex) this.writeSample(series, second, xScale, yScale)
    }
  }

  /** @hot */
  protected writeSample(series: SampleSeries, index: number, xScale: Scale, yScale: Scale): void {
    const offset = this.count * 2

    this.points[offset] = xScale.forward(series.getX(index)) - this.originX
    this.points[offset + 1] = yScale.forward(series.getY(index)) - this.originY
    this.count++
  }

  /** Cuts the first and last segments where they leave the coverage: a far end has no precise place on screen. @hot */
  protected cutEdges(): void {
    if (this.count < 2) return

    this.cutEdge(0, 2, this.coverageStart - this.originX)
    this.cutEdge((this.count - 1) * 2, (this.count - 2) * 2, this.coverageEnd - this.originX)
  }

  /** @hot */
  protected cutEdge(outer: number, inner: number, edge: number): void {
    const { points } = this
    const outerX = points[outer]!
    const innerX = points[inner]!

    // Only when the edge lies between the two
    if ((outerX - edge) * (innerX - edge) >= 0) return

    points[outer + 1] = points[outer + 1]! + (points[inner + 1]! - points[outer + 1]!) * ((edge - outerX) / (innerX - outerX))
    points[outer] = edge
  }

  protected reserve(count: number): void {
    if (this.points.length < count * 2) this.points = new Float32Array(2 ** Math.ceil(Math.log2(count * 2)))
  }
}

/** What a `SeriesWindow` is made to fit: a series, the two views it is drawn in, and how many device pixels wide that is. */
export interface SeriesWindowRequest {
  series: SampleSeries
  x: AxisView
  y: AxisView
  pixels: number
  /** Writes every sample in order, whatever the view: for marks that draw each one, such as a scatter. Default: false. */
  keepsAll?: boolean
  /**
   * Leaves each sample at its own place (`getPlace`), so that a stream writes only the samples appended since the last
   * `update`, `writtenFrom` to `writtenTo`. Without `keepsAll`, a view much narrower than the series gets those around it.
   * Default: false.
   */
  keepsPlaces?: boolean
}
