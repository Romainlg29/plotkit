import type { EnvelopeLevel } from './EnvelopePyramid.js'
import type { SampleSeries } from './SampleSeries.js'
import type { Scale } from './scale.js'
import { SeriesWindow, type SeriesWindowRequest } from './SeriesWindow.js'

/** What a `BandWindow` is made to fit. */
export interface BandWindowRequest extends SeriesWindowRequest {
  /** The other edge: a y for each sample of `series`, by number. */
  base: SampleSeries
}

/**
 * The points of a band that a view needs, as a `SeriesWindow` gives those of a line: with more samples than pixels, each
 * bucket is one point, from the lowest of the band to its highest.
 *
 * @example
 * ```ts
 * import { AxisView, BandWindow, toSampleSeries } from '@plotkit/core'
 * const band = new BandWindow()
 * const views = { x: new AxisView({ domain: [0, 2] }), y: new AxisView({ domain: [0, 9] }), pixels: 800 }
 * band.updateBand({ series: toSampleSeries([5, 6, 8]), base: toSampleSeries([1, 2, 3]), ...views })
 * console.log(band.points[1], band.bases[0]) // both less band.originY
 * ```
 */
export class BandWindow extends SeriesWindow {
  /** The y of the other edge at each point, less `originY`. */
  bases = new Float32Array(128)
  protected base: SampleSeries | null = null
  protected baseVersion = -1

  /** Makes the points fit the views. Returns whether any were written. @hot */
  updateBand(request: BandWindowRequest): boolean {
    const { base, series } = request

    if (base.length !== series.length || series.capacity !== null) refuseBase(series.length, base.length)

    // Another edge writes every point again
    if (base !== this.base || base.version !== this.baseVersion) this.series = null

    this.base = base
    this.baseVersion = base.version

    return this.update(request)
  }

  /** @hot */
  protected override fillFromLevel(series: SampleSeries, level: EnvelopeLevel, from: number, to: number): void {
    const base = this.base!
    const baseLevel = base.readPyramid()!.levels[series.readPyramid()!.levels.indexOf(level)]!
    const xScale = this.xScale!
    const yScale = this.yScale!
    const lastBucket = (to - 1) >> level.shift

    this.reserve(((to - from) >> level.shift) + 2)
    for (let bucket = from >> level.shift; bucket <= lastBucket; bucket++) {
      const isEmpty = level.highest[bucket]! < 0 || baseLevel.lowest[bucket]! < 0
      const middle = Math.min(series.endIndex - 1, (bucket << level.shift) + (1 << (level.shift - 1)))
      const offset = this.count * 2

      this.points[offset] = xScale.forward(series.getX(middle)) - this.originX
      if (isEmpty) this.points[offset + 1] = Number.NaN
      else {
        // Either edge can be the upper one
        const highest = Math.max(series.getY(level.highest[bucket]!), base.getY(baseLevel.highest[bucket]!))
        const lowest = Math.min(series.getY(level.lowest[bucket]!), base.getY(baseLevel.lowest[bucket]!))

        this.points[offset + 1] = yScale.forward(highest) - this.originY
        this.bases[this.count] = yScale.forward(lowest) - this.originY
      }

      this.count++
    }
  }

  /** @hot */
  protected override writeSample(series: SampleSeries, index: number, xScale: Scale, yScale: Scale): void {
    this.bases[this.count] = yScale.forward(this.base!.getY(index)) - this.originY
    super.writeSample(series, index, xScale, yScale)
  }

  /** @hot */
  protected override cutEdge(outer: number, inner: number, edge: number): void {
    const { points, bases } = this
    const outerX = points[outer]!
    const innerX = points[inner]!

    if ((outerX - edge) * (innerX - edge) < 0) {
      bases[outer / 2] = bases[outer / 2]! + (bases[inner / 2]! - bases[outer / 2]!) * ((edge - outerX) / (innerX - outerX))
    }

    super.cutEdge(outer, inner, edge)
  }

  protected override reserve(count: number): void {
    super.reserve(count)
    if (this.bases.length < this.points.length / 2) this.bases = new Float32Array(this.points.length / 2)
  }
}

const refuseBase = (samples: number, bases: number): never => {
  throw new Error(`A base needs a y per sample, of data that is not a stream: ${samples}, not ${bases}.`)
}
