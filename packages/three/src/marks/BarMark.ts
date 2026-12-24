import {
  type AxisView,
  type Domain,
  type NumberList,
  offsetPosition,
  type SampleData,
  SampleGroups,
  type SampleSeries,
  type Scale,
  toSampleSeries,
} from '@plotkit/core'

import { readBoxMaterial } from '../materials/boxMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { ColorReader, PlotFrame } from '../PlotFrame.js'
import { readBasePosition, widenRange } from './AreaMark.js'
import { Mark, type MarkExtent, type MarkScales, type Subscribable, type ViewedMarkOptions, type PlotPlace } from './Mark.js'
import { fadeOtherGroups, pickColors, type SampleColors, writeColors } from './pointColors.js'
import { type ReadableParts, readSamples, readSpan } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `BarMark`. */
export interface BarMarkOptions extends ViewedMarkOptions, MovingMarkOptions {
  /** The middle and the end of each bar. Arrays are read in place. */
  data: SampleData
  /** `'across'` lays the bars on their side: the middles are on the y axis and the ends on the x axis. Default: `'up'`. */
  direction?: 'up' | 'across'
  /** How thick a bar is, in the values it stands on; a list has one per bar. Default: 0.8 of the smallest step between two bars. */
  barWidth?: number | NumberList
  /** Moves every bar, in the values they stand on: for bars side by side. Default: 0. */
  offset?: number
  /** The value bars start from; a list has one per bar, for stacks and ranges. Default: 0, or the start of the view where 0 has no place. */
  base?: number | NumberList
  /** What is read out for each, where its end is not its value, as in a stack. Default: its end, or both ends when it has a base of its own. */
  values?: NumberList
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** A colour per bar, in place of `fill`. */
  fills?: SampleColors
  /** The bars that stand out, by their numbers in the data as `plot.hit` gives them: the others fade. Default: null, none fades. */
  selected?: NumberList | null
  /** Default: 1. */
  opacity?: number
  /** Rounds the corners away from the base, in pixels. Default: 0. */
  cornerRadius?: number
  /** Which corners `cornerRadius` rounds: `'all'` for ranges, which stand on nothing. Default: `'end'`. */
  roundedCorners?: 'end' | 'all'
  /** Room between two bars that touch, in pixels, whatever the zoom. Default: 0. */
  gap?: number
  /** The shortest a bar gets, in pixels, for one that would not show. Default: 0. */
  minimumLength?: number
  /**
   * Bars nearer to each other than this many pixels are drawn as one, as far as the furthest of them reaches and in its colour. 0 draws each.
   * Bars out of order or with a list of widths are always drawn one by one. Default: 1.
   */
  mergeBelow?: number
}

/**
 * The smallest step between two samples: 1 without any.
 * @example
 *
 * @internal
 */
export const findSmallestStep = (series: SampleSeries): number => {
  let smallest = Infinity

  for (let index = series.firstIndex + 1; index < series.endIndex; index++) {
    const step = Math.abs(series.getX(index) - series.getX(index - 1))

    if (step > 0 && step < smallest) smallest = step
  }

  return Number.isFinite(smallest) ? smallest : 1
}

/** The value some way from another, past what a scale leaves out. */
const moveValue = (scale: Scale | undefined, value: number, distance: number): number =>
  scale?.offset === undefined ? value + distance : scale.inverse(scale.offset(value, distance))

/** How long the axis is that the bars stand on, in pixels. Around a circle none are merged. */
const measureLength = ({ polar, left, right, top, bottom }: PlotFrame, isAcross: boolean): number => {
  if (polar !== null) return Infinity

  return isAcross ? bottom - top : right - left
}

/** What bars were written for: other data, options or scales write them again. */
interface WrittenBars {
  readonly series: SampleSeries
  readonly version: number
  readonly placeScale: Scale
  readonly valueScale: Scale
  /** Null when each bar has its own. */
  readonly basePosition: number | null
  readonly readColor: ColorReader
  readonly selected: NumberList | null
}

/**
 * A bar from a base value to each sample. In a polar plot it is a piece of a ring. Of more bars than pixels, those that share
 * a pixel are drawn as one, so a million stay smooth.
 *
 * @example
 * ```ts
 * import { BarMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [-0.5, 3.5], y: [0, 10] })
 * plot.add(new BarMark({ data: [2, 8, 3, 9], fill: '#38bdf8', cornerRadius: 4 }))
 * ```
 */
export class BarMark extends Mark<BarMarkOptions> {
  protected readonly buffers = new InstanceBuffers([
    { name: 'corners', kind: 'vec4' },
    { name: 'color', kind: 'color' },
  ])

  protected readonly mesh = new PlotMesh(this.buffers.geometry, readBoxMaterial())
  protected readonly groups = new SampleGroups()
  /** Which sample gives each bar its colour, counted from the first, when bars are not simply all of them. */
  protected chosen = new Uint32Array(0)
  protected readonly reach = { start: 0, end: 0, furthest: 0 }
  protected written: WrittenBars | null = null
  protected usualWidth: { series: SampleSeries | null; version: number; width: number } = { series: null, version: -1, width: 1 }
  /** Taken off the values bars stand on. */
  protected origin = 0

  constructor(options: BarMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<BarMarkOptions> {
    return { data: 'samples', base: 'numbers', barWidth: 'numbers', offset: 'numbers' }
  }

  protected override readEntry(name: keyof BarMarkOptions): number | NumberList | null {
    return name === 'data' ? (this.options.base ?? 0) : null
  }

  /** Bars that pass each other would look narrow: the smallest step between them says nothing then. */
  protected override pinOptions({ data, barWidth, base = 0, offset = 0 }: BarMarkOptions): Partial<BarMarkOptions> {
    return { barWidth: barWidth ?? findSmallestStep(toSampleSeries(data)) * 0.8, base, offset }
  }

  /** The samples drawn. */
  get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  override readExtent(scales?: MarkScales): MarkExtent {
    const { series } = this
    const { base = 0, direction = 'up' } = this.options
    const places = this.readPlaces(direction === 'up' ? scales?.x : scales?.y)
    const values = widenRange(series.readYRange(), typeof base === 'number' ? [base, base] : toSampleSeries(base).readYRange())

    return direction === 'up' ? { x: places, y: values } : { x: values, y: places, xPadding: 0.05, yPadding: 0 }
  }

  override readParts(): ReadableParts {
    const { direction, offset = 0, base, values } = this.options
    const parts = readSamples(this.series, (index, place, end) => {
      const span = readSpan({ index, end, base, values })

      return direction === 'across' ? { x: end, y: place + offset, place, isAcross: true, ...span } : { x: place + offset, y: end, place, ...span }
    })

    // Bars on their side are in no order along x
    return direction === 'across' ? { ...parts, findNearest: () => null } : parts
  }

  /** The bar at a point, or right beside it for one a pixel wide. Of several there, the furthest reaching, as the one drawn for them. */
  override findPart({ x, y }: PlotPlace): number | null {
    const { series, written } = this
    const isAcross = this.options.direction === 'across'

    if (written === null) return null

    const { placeScale, valueScale } = written
    const [place, value] = isAcross ? [placeScale.forward(y), valueScale.forward(x)] : [placeScale.forward(x), valueScale.forward(y)]
    const { slack, valueSlack } = this.readSlack(isAcross)
    const [from, to] = this.findColumn(placeScale, place, slack)
    let found: number | null = null
    let furthest = -1

    for (let index = from; index < to; index++) {
      const [left, right] = this.placeBar(placeScale, index, slack)
      const base = written.basePosition ?? valueScale.forward((this.options.base as NumberList)[index - series.firstIndex]!)
      const end = valueScale.forward(series.getY(index))
      const isInside = place >= left && place <= right && value >= Math.min(base, end) - valueSlack && value <= Math.max(base, end) + valueSlack

      if (!isInside || Math.abs(end - base) <= furthest) continue

      found = index
      furthest = Math.abs(end - base)
    }

    return found
  }

  /** How far beside a bar still is on it: a pixel for one that is thinner, two past its end. As positions of the scales. */
  protected readSlack(isAcross: boolean): { slack: number; valueSlack: number } {
    const { projection, polar } = this.mesh

    if (polar.z > 0) return { slack: 0, valueSlack: 0 }

    const [along, up] = isAcross ? [projection.z, projection.x] : [projection.x, projection.z]

    return { slack: 1 / Math.abs(along), valueSlack: 2 / Math.abs(up) }
  }

  /** The edges of a bar on the scale's line, at least `slack` from its middle. */
  protected placeBar(scale: Scale, index: number, slack: number): readonly [left: number, right: number] {
    const { series } = this
    const { barWidth = this.readUsualWidth(), offset = 0 } = this.options
    const half = (typeof barWidth === 'number' ? barWidth : barWidth[index - series.firstIndex]!) / 2
    const middle = series.getX(index)
    const [left, right] = [offsetPosition(scale, middle, offset - half), offsetPosition(scale, middle, offset + half)]
    const missing = Math.max(0, slack - Math.abs(right - left) / 2)

    return [Math.min(left, right) - missing, Math.max(left, right) + missing]
  }

  /** The bars that may be at a place: all of them when they are in no order, or each as wide as it likes. */
  protected findColumn(scale: Scale, place: number, slack: number): readonly [from: number, to: number] {
    const { series } = this
    const { barWidth = this.readUsualWidth(), offset = 0 } = this.options

    if (!series.sorted || typeof barWidth !== 'number') return [series.firstIndex, series.endIndex]

    const low = moveValue(scale, scale.inverse(place - slack), -offset - barWidth / 2)
    const high = moveValue(scale, scale.inverse(place + slack), -offset + barWidth / 2)

    return [Math.max(series.firstIndex, series.findIndexAt(low) - 1), Math.min(series.endIndex, series.findIndexAt(high) + 1)]
  }

  override update(frame: PlotFrame): void {
    const { mesh, options } = this
    const { xView: x = frame.x, yView: y = frame.y, fill = frame.ink, fills, opacity = 1, cornerRadius = 0, roundedCorners = 'end' } = options
    const isAcross = options.direction === 'across'
    const [red, green, blue, alpha] = fills === undefined ? frame.readColor(fill) : ([1, 1, 1, 1] as const)

    this.writeBars({ place: isAcross ? y : x, value: isAcross ? x : y, length: measureLength(frame, isAcross) }, frame.readColor)
    applyFrame(mesh, frame, { x, y, ...(isAcross ? { originY: this.origin } : { originX: this.origin }) })
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.set(cornerRadius, roundedCorners === 'end' ? 1 : 0, this.readGap(alpha * opacity), isAcross ? 1 : 0)
    mesh.detail.x = options.minimumLength ?? 0
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  protected override optionsChanged(): void {
    this.written = null
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series, this.options.xView, this.options.yView]
  }

  /** From the outer edge of the first bar to that of the last. */
  protected readPlaces(scale?: Scale): Domain | null {
    const { series } = this
    const range = series.readXRange()

    if (range === null) return null

    const { barWidth = this.readUsualWidth(), offset = 0 } = this.options

    if (typeof barWidth === 'number') return [moveValue(scale, range[0], offset - barWidth / 2), moveValue(scale, range[1], offset + barWidth / 2)]

    let [low, high] = range

    for (let i = 0; i < series.length; i++) {
      const middle = series.getX(series.firstIndex + i)

      low = Math.min(low, moveValue(scale, middle, offset - barWidth[i]! / 2))
      high = Math.max(high, moveValue(scale, middle, offset + barWidth[i]! / 2))
    }

    return [low, high]
  }

  protected readUsualWidth(): number {
    const { series, usualWidth } = this

    if (usualWidth.series !== series || usualWidth.version !== series.version) {
      this.usualWidth = { series, version: series.version, width: findSmallestStep(series) * 0.8 }
    }

    return this.usualWidth.width
  }

  /** Room between two bars. Merged ones touch, and each ends within a pixel: half a pixel more on each side leaves no seam. */
  protected readGap(alpha: number): number {
    if (this.groups.size > 1) return alpha < 1 ? 0 : -1

    return this.options.gap ?? 0
  }

  protected checkLengths(): void {
    const { series } = this
    const { base, barWidth } = this.options

    for (const [name, list] of [
      ['base', base],
      ['barWidth', barWidth],
    ] as const) {
      if (typeof list === 'object' && list.length < series.length) {
        throw new Error(`BarMark: ${name} needs a value per bar: ${series.length}, not ${list.length}.`)
      }
    }
  }

  protected isWrittenFor(wanted: WrittenBars): boolean {
    const { written } = this

    return written !== null && (Object.keys(wanted) as (keyof WrittenBars)[]).every(key => written[key] === wanted[key])
  }

  protected writeBars({ place, value, length }: { place: AxisView; value: AxisView; length: number }, readColor: ColorReader): void {
    const { series, groups, options } = this
    const { base = 0, fills, barWidth, mergeBelow = 1, selected = null } = options
    const areOther = groups.update({ series, view: place, length, mergeBelow: typeof barWidth === 'object' ? 0 : mergeBelow })
    const basePosition = typeof base === 'number' ? readBasePosition(value, base) : null
    const wanted = { series, version: series.version, placeScale: place.scale, valueScale: value.scale, basePosition, readColor, selected }

    if (this.isWrittenFor(wanted) && !areOther) return

    this.checkLengths()
    this.written = wanted
    this.origin = series.length === 0 ? 0 : place.scale.forward(series.getX(series.firstIndex))
    if (!Number.isFinite(this.origin)) this.origin = 0

    const { count } = groups

    this.buffers.reserve(count)
    this.mesh.geometry = this.buffers.geometry
    this.writeCorners(place, value, basePosition)
    if (fills === undefined || count === series.length) writeColors(this.buffers.colors('color'), fills, { count, first: 0 }, readColor)
    else pickColors(this.buffers.colors('color'), fills, this.chosen.subarray(0, count), readColor)

    if (selected !== null) fadeOtherGroups(this.buffers.colors('color'), groups, { selected, first: series.firstIndex, count: series.length })

    this.buffers.commit(count)
    this.mesh.visible = count > 0
  }

  /** @hot */
  protected writeCorners(place: AxisView, value: AxisView, sharedBase: number | null): void {
    const { series, origin, groups } = this
    const { barWidth, offset = 0, direction } = this.options
    const corners = this.buffers.floats('corners')
    const usualWidth = barWidth === undefined ? this.readUsualWidth() : 0
    const alongPlace = direction === 'across' ? 1 : 0

    if (this.chosen.length < groups.count) this.chosen = new Uint32Array(2 ** Math.ceil(Math.log2(groups.count)))

    for (let i = 0; i < groups.count; i++) {
      groups.select(i)
      this.measureReach(value.scale, sharedBase ?? this.findLowestBase(value))
      const { first, last } = groups
      const half = (typeof barWidth === 'object' ? barWidth[first - series.firstIndex]! : (barWidth ?? usualWidth)) / 2

      this.chosen[i] = this.reach.furthest - series.firstIndex
      corners[i * 4 + alongPlace] = offsetPosition(place.scale, series.getX(first), offset - half) - origin
      corners[i * 4 + 1 - alongPlace] = this.reach.start
      corners[i * 4 + 2 + alongPlace] = offsetPosition(place.scale, series.getX(last), offset + half) - origin
      corners[i * 4 + 3 - alongPlace] = this.reach.end
    }
  }

  /** How far the bars of the group selected go from their base: past it on both sides when some are below. @hot */
  protected measureReach(scale: Scale, base: number): void {
    const { reach, groups, series } = this
    const low = groups.lowest < 0 ? Number.NaN : scale.forward(series.getY(groups.lowest))
    const high = groups.highest < 0 ? Number.NaN : scale.forward(series.getY(groups.highest))
    const isAbove = high >= base

    reach.start = isAbove && low < base ? low : base
    reach.end = isAbove ? high : low
    if (Number.isNaN(reach.end)) reach.end = base

    reach.furthest = Math.abs(low - base) > Math.abs(high - base) ? groups.lowest : groups.highest
  }

  /** Where the lowest bar of the group selected starts, with a base for each. @hot */
  protected findLowestBase(value: AxisView): number {
    const { first, last } = this.groups
    const { firstIndex } = this.series
    const base = this.options.base as NumberList
    let lowest = readBasePosition(value, base[first - firstIndex])

    for (let index = first + 1; index <= last; index++) lowest = Math.min(lowest, readBasePosition(value, base[index - firstIndex]))

    return lowest
  }
}
