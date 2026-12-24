import { SeriesWindow, toSampleSeries, type AxisView, type ColorRamp, type Domain, type NumberList, type SampleData, type SampleSeries } from '@plotkit/core'

import { readPointMaterial } from '../materials/pointMaterial.js'
import { readRampRow } from '../materials/rampAtlas.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { ColorReader, PlotFrame } from '../PlotFrame.js'
import { createFlatTest } from './boxTests.js'
import { findSamplesInside, type MarkPlacement } from './findInside.js'
import { readDevicePixels } from './frameSize.js'
import type { PixelOutline } from './PixelOutline.js'
import { Mark, type MarkExtent, type PlotPlace, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from './markColors.js'
import { fadeOthers, type SampleColors, writeColors } from './pointColors.js'
import { readSampleRange, SampleValues } from './SampleValues.js'
import { type ReadableParts, readSamples } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The shape drawn at each sample. */
export type ScatterSymbol = 'circle' | 'square' | 'diamond' | 'triangle' | 'cross' | 'dash'

/** The options of a `ScatterMark`. */
export interface ScatterMarkOptions extends ViewedMarkOptions, MovingMarkOptions {
  /** The samples, in any order. Arrays are read in place; a NaN leaves its sample out. */
  data: SampleData
  /** In pixels, whatever the zoom. Default: 3. */
  radius?: number
  /** Multiplies each sample's radius, in the order of the data. Default: 1 each. */
  sizes?: NumberList
  /** Default: `'circle'`. */
  symbol?: ScatterSymbol
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** A colour per sample, in place of `fill`. */
  fills?: SampleColors
  /** Colours each sample by its value, from the first colour at the lowest to the last at the highest. `fills` go before it. */
  ramp?: ColorRamp
  /** The numbers `ramp` and `filterRange` read, in the order of the data. Default: the `values` of the data, which a stream appends to. */
  values?: NumberList
  /** The values of the ramp's first and last colours. Default: the lowest and highest. Set it for a stream, whose colours then stay. */
  valueRange?: Domain
  /** Shows only the samples whose value is from one number to another. Moving it costs nothing, whatever the size of the data. */
  filterRange?: Domain
  /** The samples that stand out, by their numbers in the data as `plot.hit` gives them: the others fade. Default: null, none fades. */
  selected?: NumberList | null
  /** Default: 1. */
  opacity?: number
  /** The outline's colour. Default: no outline. */
  stroke?: string
  /** In pixels. Default: 1 with a `stroke`. */
  strokeWidth?: number
}

const SYMBOLS = { circle: 0, square: 1, diamond: 2, triangle: 3, cross: 4, dash: 5 } as const

/**
 * A symbol at each sample. Panning and zooming move them on the GPU, and a stream sends it only the samples appended, so a
 * million stay smooth. It can colour them by a third number, or show some of them, which the GPU does too.
 *
 * @example
 * ```ts
 * import { Plot, ScatterMark } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 1], y: [0, 1] })
 * const data = { x: [0.2, 0.5, 0.9], y: [0.4, 0.1, 0.7] }
 * plot.add(new ScatterMark({ data, radius: 5, fills: ['tomato', 'gold', 'teal'] }))
 * ```
 */
export class ScatterMark extends Mark<ScatterMarkOptions> {
  protected readonly buffers = new InstanceBuffers([
    { name: 'center', kind: 'vec2' },
    { name: 'size', kind: 'float' },
    { name: 'color', kind: 'color' },
    { name: 'value', kind: 'float' },
  ])

  protected readonly mesh = new PlotMesh(this.buffers.geometry, readPointMaterial())
  protected readonly window = new SeriesWindow()
  protected readonly values = new SampleValues()
  protected xView: AxisView | null = null
  protected placement: MarkPlacement | null = null
  protected writtenSizes: NumberList | undefined
  protected writtenFills: SampleColors | undefined
  protected writtenSelected: NumberList | null = null
  /** Another one when the page's theme changed, and with it what a CSS variable means. */
  protected writtenReader: ColorReader | null = null

  constructor(options: ScatterMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<ScatterMarkOptions> {
    return { data: 'samples', sizes: 'numbers', values: 'numbers', radius: 'numbers' }
  }

  /** The samples drawn. */
  get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  override get swatch(): MarkSwatch {
    const { ramp, fill, stroke } = this.options

    return { shape: 'dot', color: this.isRamped ? createRampSwatch(ramp!) : (fill ?? stroke) }
  }

  override get colorScale(): MarkColorScale | null {
    const { series } = this
    const { ramp, values, valueRange } = this.options

    return this.isRamped ? { ramp: ramp!, range: valueRange ?? readSampleRange(series, values) ?? [0, 1], source: series } : null
  }

  override readExtent(): MarkExtent {
    // Room for the symbols at the edges
    return { x: this.series.readXRange(), y: this.series.readYRange(), xPadding: 0.03 }
  }

  override readParts(): ReadableParts {
    const { filterRange } = this.options

    return readSamples(this.series, filterRange && ((index, x, y) => (this.values.isWithin(index, filterRange) ? { x, y } : null)))
  }

  override findInside(outline: PixelOutline, frame: PlotFrame): readonly number[] {
    const { filterRange } = this.options

    return findSamplesInside(this.series, outline, this.placeIn(frame), filterRange && (index => !this.values.isWithin(index, filterRange)))
  }

  override update(frame: PlotFrame): void {
    const { options, mesh, window, isRamped } = this
    const { xView: x = frame.x, yView: y = frame.y, radius = 3, symbol = 'circle', fills, fill = frame.ink, opacity = 1, stroke } = options
    const isRewritten = window.update({
      series: this.series,
      x,
      y,
      pixels: readDevicePixels(frame),
      keepsPlaces: true,
      keepsAll: this.hasOwnStyles || options.values !== undefined,
    })

    this.writeChanges(isRewritten, frame.readColor)
    this.writeValues(isRewritten)
    this.xView = x
    this.placement = { frame, x, y }
    mesh.visible = window.count > 0

    const [red, green, blue, alpha] = fills === undefined && !isRamped ? frame.readColor(fill) : WHITE

    applyFrame(mesh, frame, { x, y, originX: window.originX, originY: window.originY })
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.set(radius, SYMBOLS[symbol], stroke === undefined ? 0 : (options.strokeWidth ?? 1), isRamped ? readRampRow(options.ramp!) : -1)
    if (stroke !== undefined) mesh.detail.set(...frame.readColor(stroke))
  }

  /** The number of the sample drawn closest to a point of the plot in pixels, within `reach` of it; null when there is none. */
  findAt(xPixels: number, yPixels: number, reach = 12): number | null {
    const { mesh, window, values } = this
    const { filterRange } = this.options
    const { projection, polar } = mesh
    const [from, to] = this.findColumn(xPixels, reach)
    let closest: number | null = null
    let shortest = reach * reach
    const candidates = this.findCandidates(xPixels, yPixels, reach)
    const count = candidates?.length ?? to - from

    for (let i = 0; i < count; i++) {
      const index = candidates === null ? from + i : candidates[i]!

      if (index < from || index >= to) continue

      if (filterRange !== undefined && !values.isWithin(index, filterRange)) continue

      const place = window.getPlace(index)
      let x = window.points[place * 2]! * projection.x + projection.y
      let y = window.points[place * 2 + 1]! * projection.z + projection.w

      if (polar.z > 0) [x, y] = [polar.x + Math.cos(x) * y, polar.y + Math.sin(x) * y]

      const distance = (x - xPixels) ** 2 + (y - yPixels) ** 2

      // A NaN is near nothing. Of two as near, the one on top
      if (!(distance <= shortest) || (distance === shortest && closest !== null && index < closest)) continue

      shortest = distance
      closest = index
    }

    return closest
  }

  override findPart({ xPixels, yPixels }: PlotPlace): number | null {
    return this.findAt(xPixels, yPixels)
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series, this.options.xView, this.options.yView]
  }

  /** The samples that may be within `reach` of a place, where an index of them is ready: null for all of the column. */
  protected findCandidates(xPixels: number, yPixels: number, reach: number): Uint32Array | null {
    const { series, placement } = this

    if (placement?.frame.polar !== null) return null

    series.prepareIndex()

    return series.findCandidates(createFlatTest(placement, { left: xPixels - reach, right: xPixels + reach, top: yPixels - reach, bottom: yPixels + reach }))
  }

  /** The samples whose x may be within `reach` of a place: every one when they are in no order. */
  protected findColumn(xPixels: number, reach: number): readonly [from: number, to: number] {
    const { series, mesh, window, xView } = this
    const { projection, polar } = mesh
    const [start, end] = window.drawnRange

    if (!series.sorted || polar.z > 0 || xView === null) return [start, end]

    const readX = (pixels: number): number => xView.scale.inverse((pixels - projection.y) / projection.x + window.originX)
    const edges = [readX(xPixels - reach), readX(xPixels + reach)] as const

    // One more on each side for what the arithmetic rounds off
    return [Math.max(start, series.findIndexAt(Math.min(...edges)) - 1), Math.min(end, series.findIndexAt(Math.max(...edges)) + 1)]
  }

  /** Sends the values that the samples are coloured or filtered by: those of the samples just written, or all of them. */
  protected writeValues(isRewritten: boolean): void {
    const { series, window, buffers, values, mesh, options } = this

    if (options.filterRange !== undefined || this.isRamped) {
      const isOther = values.follow(series, options.values, buffers.floats('value'))

      if (isOther || isRewritten) {
        const [first, end] = window.drawnRange
        // A list of values moves on as a stream forgets the oldest
        const from = isOther || options.values !== undefined ? first : Math.max(first, window.writtenFrom)
        const samples = { from, to: end, places: window }
        const isWhole = end - from >= window.count

        if (isWhole) values.chooseOrigin(samples)

        values.write(samples)
        if (isWhole) buffers.commit(window.count, VALUE_FIELD)
        else this.commitPlaces(from, end, VALUE_FIELD)
      }
    }

    values.applyTo(mesh.valueRange, options)
  }

  protected get isRamped(): boolean {
    return this.options.ramp !== undefined && this.options.fills === undefined
  }

  /** Has the samples `from` to `to` sent, in one part, or two when a stream's room starts over between them. */
  protected commitPlaces(from: number, to: number, fields: readonly string[]): void {
    const { series, window, buffers } = this
    const first = window.getPlace(from)
    const untilEnd = Math.min(to - from, (series.capacity ?? window.count) - first)

    buffers.commitPart(window.count, first, untilEnd, fields)
    buffers.commitPart(window.count, 0, to - from - untilEnd, fields)
  }

  /** Whether sizes or colours are written sample by sample. */
  protected get hasOwnStyles(): boolean {
    const { sizes, fills, selected } = this.options

    return sizes !== undefined || fills !== undefined || (selected !== undefined && selected !== null)
  }

  protected writeChanges(isRewritten: boolean, readColor: ColorReader): void {
    const { sizes, fills, selected = null } = this.options
    const isRecolored = selected !== this.writtenSelected || (fills !== undefined && readColor !== this.writtenReader)
    const isRestyled = isRecolored || sizes !== this.writtenSizes || fills !== this.writtenFills

    // Sizes and colours follow the order of the samples, which moves on as a stream forgets the oldest
    if (isRestyled || (isRewritten && this.hasOwnStyles)) this.writeSamples(readColor)
    else if (isRewritten) this.writePlaces()
  }

  /** Sends the samples just written, in one part, or two when a stream's room starts over between them. */
  protected writePlaces(): void {
    const { series, window, buffers } = this
    const { count, writtenFrom, writtenTo } = window
    const written = writtenTo - writtenFrom

    if (this.reserve() || written === count) {
      this.writePart(0, count)
      buffers.commit(count, PLACE_FIELDS)

      return
    }

    const first = window.getPlace(writtenFrom)
    const untilEnd = Math.min(written, (series.capacity ?? count) - first)

    this.writePart(first, untilEnd)
    this.writePart(0, written - untilEnd)
    this.commitPlaces(writtenFrom, writtenTo, PLACE_FIELDS)
  }

  /** Makes room for what a stream will hold. Returns whether what was written is lost. */
  protected reserve(): boolean {
    const isReplaced = this.buffers.reserve(this.series.capacity ?? this.window.count)

    this.mesh.geometry = this.buffers.geometry

    return isReplaced
  }

  /** Copies the places of `length` samples from slot `start` on. @hot */
  protected writePart(start: number, length: number): void {
    const { points } = this.window
    const centers = this.buffers.floats('center')
    const sizes = this.buffers.floats('size')

    for (let slot = start; slot < start + length; slot++) {
      const x = points[slot * 2]!
      const y = points[slot * 2 + 1]!
      const isGap = Number.isNaN(x) || Number.isNaN(y)

      // Shaders make no promise about NaN, so its symbol gets no area instead
      centers[slot * 2] = isGap ? 0 : x
      centers[slot * 2 + 1] = isGap ? 0 : y
      sizes[slot] = isGap ? NO_SIZE : 1
    }
  }

  /** Writes everything, with each sample's own size and colour. */
  protected writeSamples(readColor: ColorReader): void {
    const { series, buffers } = this
    const { count } = this.window
    const { sizes, fills, selected = null } = this.options

    if (sizes !== undefined && sizes.length < count) throw new Error(`ScatterMark: give a size per sample: ${count}, not ${sizes.length}.`)

    this.reserve()
    this.writePart(0, count)
    if (sizes !== undefined) {
      const target = buffers.floats('size')

      for (let i = 0; i < count; i++) {
        const slot = series.getSlot(series.firstIndex + i)

        if (target[slot] !== NO_SIZE) target[slot] = sizes[i]!
      }
    }

    writeColors(buffers.colors('color'), fills, { count, first: series.getSlot(series.firstIndex) }, readColor)
    if (selected !== null) fadeOthers(buffers.colors('color'), { selected, first: series.firstIndex, count, readSlot: index => series.getSlot(index) })

    buffers.commit(count)
    this.writtenSelected = selected
    this.writtenSizes = sizes
    this.writtenFills = fills
    this.writtenReader = readColor
  }
}

const WHITE = [1, 1, 1, 1] as const
const PLACE_FIELDS = ['center', 'size'] as const
const VALUE_FIELD = ['value'] as const
/** A size below 0 draws nothing. */
const NO_SIZE = -1
