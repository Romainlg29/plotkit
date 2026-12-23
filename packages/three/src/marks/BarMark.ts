import { type AxisView, type Domain, type NumberList, offsetPosition, type SampleData, type SampleSeries, type Scale, toSampleSeries } from '@plotkit/core'

import { readBoxMaterial } from '../materials/boxMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { ColorReader, PlotFrame } from '../PlotFrame.js'
import { readBasePosition, widenRange } from './AreaMark.js'
import { Mark, type MarkExtent, type MarkScales, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { type SampleColors, writeColors } from './pointColors.js'
import { type ReadableParts, readSamples, readSpan } from './readableParts.js'

/** The options of a `BarMark`. */
export interface BarMarkOptions extends ViewedMarkOptions {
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
}

const findSmallestStep = (series: SampleSeries): number => {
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

/** What bars were written for: other data, options or scales write them again. */
interface WrittenBars {
  readonly series: SampleSeries
  readonly version: number
  readonly placeScale: Scale
  readonly valueScale: Scale
  /** Null when each bar has its own. */
  readonly basePosition: number | null
  readonly readColor: ColorReader
}

/**
 * A bar from a base value to each sample. In a polar plot it is a piece of a ring.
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
  protected written: WrittenBars | null = null
  protected usualWidth: { series: SampleSeries | null; version: number; width: number } = { series: null, version: -1, width: 1 }
  /** Taken off the values bars stand on. */
  protected origin = 0

  constructor(options: BarMarkOptions) {
    super(options)
    this.add(this.mesh)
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

  override update(frame: PlotFrame): void {
    const { mesh, options } = this
    const { x = frame.x, y = frame.y, fill = frame.ink, fills, opacity = 1, cornerRadius = 0, roundedCorners = 'end', gap = 0 } = options
    const isAcross = options.direction === 'across'
    const [red, green, blue, alpha] = fills === undefined ? frame.readColor(fill) : ([1, 1, 1, 1] as const)

    this.writeBars(isAcross ? y : x, isAcross ? x : y, frame.readColor)
    applyFrame(mesh, frame, { x, y, ...(isAcross ? { originY: this.origin } : { originX: this.origin }) })
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.set(cornerRadius, roundedCorners === 'end' ? 1 : 0, gap, isAcross ? 1 : 0)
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
    return [this.series, this.options.x, this.options.y]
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

  protected writeBars(place: AxisView, value: AxisView, readColor: ColorReader): void {
    const { series, written } = this
    const { base = 0 } = this.options
    const basePosition = typeof base === 'number' ? readBasePosition(value, base) : null
    const isCurrent =
      written?.series === series &&
      written.version === series.version &&
      written.placeScale === place.scale &&
      written.valueScale === value.scale &&
      written.basePosition === basePosition &&
      written.readColor === readColor

    if (isCurrent) return

    const { fills, barWidth } = this.options

    for (const [name, list] of [
      ['base', base],
      ['barWidth', barWidth],
    ] as const) {
      if (typeof list === 'object' && list.length < series.length) {
        throw new Error(`BarMark: ${name} needs a value per bar: ${series.length}, not ${list.length}.`)
      }
    }

    this.written = { series, version: series.version, placeScale: place.scale, valueScale: value.scale, basePosition, readColor }
    this.origin = series.length === 0 ? 0 : place.scale.forward(series.getX(series.firstIndex))
    if (!Number.isFinite(this.origin)) this.origin = 0

    this.buffers.reserve(series.length)
    this.mesh.geometry = this.buffers.geometry
    this.writeCorners(place, value, basePosition)
    writeColors(this.buffers.colors('color'), fills, { count: series.length, first: 0 }, readColor)
    this.buffers.commit(series.length)
    this.mesh.visible = series.length > 0
  }

  /** @hot */
  protected writeCorners(place: AxisView, value: AxisView, sharedBase: number | null): void {
    const { series, origin } = this
    const { barWidth, base, offset = 0, direction } = this.options
    const corners = this.buffers.floats('corners')
    const usualWidth = barWidth === undefined ? this.readUsualWidth() : 0
    const alongPlace = direction === 'across' ? 1 : 0

    for (let i = 0; i < series.length; i++) {
      const index = series.firstIndex + i
      const middle = series.getX(index)
      const half = (typeof barWidth === 'object' ? barWidth[i]! : (barWidth ?? usualWidth)) / 2
      const start = sharedBase ?? readBasePosition(value, (base as NumberList)[i])
      const end = value.scale.forward(series.getY(index))

      corners[i * 4 + alongPlace] = offsetPosition(place.scale, middle, offset - half) - origin
      corners[i * 4 + 1 - alongPlace] = start
      corners[i * 4 + 2 + alongPlace] = offsetPosition(place.scale, middle, offset + half) - origin
      corners[i * 4 + 3 - alongPlace] = Number.isNaN(end) ? start : end
    }
  }
}
