import type { AxisView } from './AxisView.js'
import type { SampleSeries } from './SampleSeries.js'

/** What `SampleGroups` are made to fit: a series, the view its x is drawn in, and how long that is on screen. */
export interface SampleGroupsRequest {
  series: SampleSeries
  view: AxisView
  /** In pixels. */
  length: number
  /** Samples nearer to each other than this many pixels are put together. 0 never does. */
  mergeBelow: number
}

/** Up to this many samples are all kept, whatever the view: it is less work than choosing them again as the view moves. */
const FEWEST_TO_CHOOSE = 4096
/** How much is kept ready on each side of the view, as a fraction of it. */
const MARGIN = 0.5
/** A view this many times narrower than what is kept leaves too much of it out of sight. */
const LARGEST_COVERAGE = 16

/**
 * Which samples a view needs, for marks that draw something wide for each, such as bars: those around it, and several as
 * one group where they are too narrow to tell apart. Groups stand still in the data, so a pan does not make them flicker.
 *
 * @example
 * ```ts
 * import { AxisView, SampleGroups, SampleSeries } from '@plotkit/core'
 * const series = new SampleSeries({ y: new Float32Array(100_000).fill(3) })
 * const groups = new SampleGroups()
 * groups.update({ series, view: new AxisView({ domain: [0, 100_000] }), length: 800, mergeBelow: 1 })
 * for (let group = 0; group < groups.count; group++) {
 *   groups.select(group)
 *   console.log(groups.first, groups.last, series.getY(groups.highest)) // 128 samples each
 * }
 * ```
 */
export class SampleGroups {
  /** How many samples are in a group: 1, or a power of two. */
  size = 1
  count = 0
  /** The numbers of the first and last sample of the group selected, and of those with the lowest and highest y: -1 when each is a gap. */
  first = 0
  last = 0
  lowest = -1
  highest = -1
  protected series: SampleSeries | null = null
  protected seriesVersion = -1
  protected scale: unknown = null
  protected from = 0
  protected to = 0
  protected coverageStart = -Infinity
  protected coverageEnd = Infinity

  /** Makes the groups fit the view. Returns whether they are others, or the samples in them. @hot */
  update({ series, view, length, mergeBelow }: SampleGroupsRequest): boolean {
    const low = Math.min(view.startPosition, view.endPosition)
    const high = Math.max(view.startPosition, view.endPosition)
    const isWhole = !series.sorted || series.length <= FEWEST_TO_CHOOSE
    const size = series.sorted ? this.chooseSize(series, countBetween(series, view, low, high) * (mergeBelow / Math.max(1, length))) : 1
    const isCurrent = series === this.series && series.version === this.seriesVersion && size === this.size && view.scale === this.scale

    if (isCurrent && this.covers(low, high)) return false

    this.series = series
    this.seriesVersion = series.version
    this.scale = view.scale
    this.size = size
    this.coverageStart = isWhole ? -Infinity : low - (high - low) * MARGIN
    this.coverageEnd = isWhole ? Infinity : high + (high - low) * MARGIN
    // One more on each side: a bar reaches into the view from a middle outside it
    this.from = isWhole ? series.firstIndex : Math.max(series.firstIndex, findAt(series, view, this.coverageStart) - 1)
    this.to = isWhole ? series.endIndex : Math.min(series.endIndex, findAt(series, view, this.coverageEnd) + 1)
    this.count = this.to > this.from ? Math.floor((this.to - 1) / size) - Math.floor(this.from / size) + 1 : 0

    return true
  }

  /** Points `first`, `last`, `lowest` and `highest` at one of the `count` groups. @hot */
  select(group: number): void {
    const { size, from, to } = this
    const start = (Math.floor(from / size) + group) * size

    this.first = Math.max(from, start)
    this.last = Math.min(to, start + size) - 1
    this.findExtremes(this.series!)
  }

  /** The same for the group that a sample is in. Returns false when it is in none of them. */
  selectAround(index: number): boolean {
    if (index < this.from || index >= this.to) return false

    this.select(Math.floor(index / this.size) - Math.floor(this.from / this.size))

    return true
  }

  /** The number of the lowest sample that another series has in the group selected: for the lows that go with these highs. */
  findLowest(other: SampleSeries): number {
    this.findExtremes(other)

    return this.lowest
  }

  protected covers(low: number, high: number): boolean {
    const kept = this.coverageEnd - this.coverageStart

    return low >= this.coverageStart && high <= this.coverageEnd && (kept === Infinity || kept <= (high - low) * LARGEST_COVERAGE)
  }

  /** The power of two that holds as many samples as are too near to each other. @hot */
  protected chooseSize(series: SampleSeries, near: number): number {
    if (!(near > 1)) return 1

    return Math.min(2 ** Math.ceil(Math.log2(near)), 2 ** Math.ceil(Math.log2(series.length)))
  }

  /** @hot */
  protected findExtremes(series: SampleSeries): void {
    const { first, last } = this
    const levels = this.size < 4 ? null : (series.readPyramid()?.levels ?? null)
    const level = levels === null ? undefined : levels[Math.min(Math.log2(this.size) - levels[0]!.shift, levels.length - 1)]

    this.lowest = -1
    this.highest = -1
    if (level === undefined) {
      for (let index = first; index <= last; index++) this.include(series, index)

      return
    }

    for (let bucket = first >> level.shift; bucket <= last >> level.shift; bucket++) {
      const lowest = level.lowest[bucket & level.mask]!
      const highest = level.highest[bucket & level.mask]!

      if (lowest < 0) continue

      if (lowest >= first && highest >= first && lowest <= last && highest <= last) {
        this.include(series, lowest)
        this.include(series, highest)
      } else {
        // Cut by the edge of what is kept, or partly forgotten by a stream
        const end = Math.min(last, ((bucket + 1) << level.shift) - 1)

        for (let index = Math.max(first, bucket << level.shift); index <= end; index++) this.include(series, index)
      }
    }
  }

  /** @hot */
  protected include(series: SampleSeries, index: number): void {
    const value = series.getY(index)

    if (Number.isNaN(value)) return

    if (this.lowest < 0 || value < series.getY(this.lowest)) this.lowest = index

    if (this.highest < 0 || value > series.getY(this.highest)) this.highest = index
  }
}

const findAt = (series: SampleSeries, view: AxisView, position: number): number => series.findIndexAt(view.scale.inverse(position))

const countBetween = (series: SampleSeries, view: AxisView, low: number, high: number): number => {
  const range = findAt(series, view, high) - findAt(series, view, low)
  const [start, end] = series.readXRange() ?? [0, 0]
  // A view wider than the data has them on a part of it only
  const covered = Math.min(high, view.scale.forward(end)) - Math.max(low, view.scale.forward(start))

  return covered > 0 ? (range * (high - low)) / covered : range
}
