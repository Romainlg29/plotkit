import type { BoxShapeOptions, Domain, NumberList, PointData } from '@plotkit/core'

import { createRampSwatch, type MarkColorScale, type MarkSwatch } from '../marks/markColors.js'
import type { MarkOptions } from '../marks/Mark.js'
import type { ScatterSymbol } from '../marks/ScatterMark.js'
import { SampleValues } from '../marks/SampleValues.js'
import { POINT_PASS, readFadedPoint3DMaterial, readPoint3DMaterial } from '../materials/point3DMaterial.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { applyFrame3D, PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import { hasOwnColors, type SampleColorOptions, SampleColorWriter, readColorScale } from './heightColors.js'
import type { MarkHit } from './Mark3D.js'
import { PointMark3D } from './PointMark3D.js'
import { applySelectedBox, PointHeights } from './pointSelection.js'
import { findPoint, type PointRange } from './PointPositions.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `Scatter3DMark`. */
export interface Scatter3DMarkOptions extends MarkOptions, SampleColorOptions, MovingMarkOptions {
  /** The points: `{ x, y, z }`, `[x, y, z]` triples, or a `PointSeries`. A NaN leaves its point out. */
  data: PointData
  /** In pixels, in the middle of the plot: nearer ones look larger. Default: 4. */
  radius?: number
  /** Multiplies each point's radius, in the order of the data. Default: 1 each. */
  sizes?: NumberList
  /** Shows only the points whose number in `values` is from one to another. Moving it costs nothing, whatever the size of the data. */
  filterRange?: Domain
  /** The points that stand out, by their numbers in the data as `plot.hit` and `findInside` give them: the others fade. Default: null, none fades. */
  selected?: NumberList | null
  /** The points in this part of space stand out, and the others fade. Moving it costs nothing: use it for a box that follows the pointer. */
  selectedBox?: BoxShapeOptions | null
  /** `'ball'` is a shaded circle. Default: `'ball'`. */
  symbol?: 'ball' | ScatterSymbol
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** Below 1, points no longer hide each other. Default: 1. */
  opacity?: number
  /** The outline's colour. Default: no outline. */
  stroke?: string
  /** In pixels. Default: 1 with a `stroke`. */
  strokeWidth?: number
}

const SYMBOLS = { ball: 0, circle: 0, square: 1, diamond: 2, triangle: 3, cross: 4, dash: 5 } as const
/** A size below 0 draws nothing. */
const NO_SIZE = -1
const WHITE = [1, 1, 1, 1] as const

/**
 * A symbol at each point of space. Turning the plot moves them on the GPU, and a stream sends it only the points appended.
 *
 * @example
 * ```ts
 * import { viridis } from '@plotkit/core'
 * import { Axes3DMark, Plot3D, Scatter3DMark } from '@plotkit/three'
 * const data = { x: [1, 2, 3], y: [3, 1, 2], z: [5, 9, 7] }
 * const plot = new Plot3D().add(new Axes3DMark(), new Scatter3DMark({ data, radius: 6, ramp: viridis }))
 * ```
 */
export class Scatter3DMark extends PointMark3D<Scatter3DMarkOptions> {
  protected readonly buffers = new InstanceBuffers([
    { name: 'center', kind: 'vec3' },
    { name: 'size', kind: 'float' },
    { name: 'color', kind: 'color' },
    { name: 'value', kind: 'float' },
  ])

  protected readonly mesh = new PlotMesh3D(this.buffers.geometry, readPoint3DMaterial(true))
  /** Those not selected. Painted after those that are, which they would hide. */
  protected readonly others = new PlotMesh3D(this.buffers.geometry, readFadedPoint3DMaterial())
  protected readonly values = new SampleValues()
  protected readonly places = { getPlace: (index: number): number => this.series.getSlot(index) }
  protected heights: PointHeights | null = null
  protected readonly colors = new SampleColorWriter()
  protected writtenSizes: NumberList | undefined

  constructor(options: Scatter3DMarkOptions) {
    super(options)
    this.add(this.mesh, this.others)
  }

  protected override get movingOptions(): MovingNames<Scatter3DMarkOptions> {
    return { data: 'points', sizes: 'numbers', radius: 'numbers' }
  }

  override findHit(xPixels: number, yPixels: number, frame: PlotFrame3D): MarkHit | null {
    const { series, buffers, positions, options } = this
    const written = { series, positions: buffers.floats('center'), origin: positions.origin, isLeftOut: (index: number) => this.isLeftOut(index) }

    return findPoint(written, { x: xPixels, y: yPixels, touching: options.radius ?? 4 }, frame)
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  override get swatch(): MarkSwatch {
    const { ramp, fill } = this.options

    return { shape: 'dot', color: ramp === undefined ? fill : createRampSwatch(ramp) }
  }

  override get colorScale(): MarkColorScale | null {
    return readColorScale(this.options, this.series)
  }

  protected override draw(frame: PlotFrame3D): void {
    const { options, mesh, others, series } = this
    const hasSelection = (options.selected ?? options.selectedBox ?? null) !== null

    this.writeChanges(frame)
    mesh.visible = series.length > 0
    others.visible = mesh.visible && hasSelection
    mesh.material = readPoint3DMaterial(this.applyStyle(mesh, frame, hasSelection ? 'selected' : 'all') >= 1)
    if (hasSelection) this.applyStyle(others, frame, 'others')
  }

  /** Writes what the shader of a mesh reads. Returns the opacity of its points. */
  protected applyStyle(mesh: PlotMesh3D, frame: PlotFrame3D, pass: keyof typeof POINT_PASS): number {
    const { options } = this
    const { radius = 4, symbol = 'ball', fill = frame.ink, opacity = 1, stroke, strokeWidth = 1, filterRange } = options
    const [red, green, blue, alpha] = hasOwnColors(options) ? WHITE : frame.readColor(fill)
    const [originX, originY, originZ] = this.positions.origin

    applyFrame3D(mesh, frame, { originX, originY, originZ })
    applySelectedBox(mesh, frame, options.selectedBox ?? null)
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.set(radius, SYMBOLS[symbol], stroke === undefined ? 0 : strokeWidth, symbol === 'ball' ? 1 : 0)
    if (stroke !== undefined) mesh.detail.set(...frame.readColor(stroke))

    this.values.applyTo(mesh.valueRange, filterRange === undefined ? {} : { filterRange })
    mesh.valueRange.x = POINT_PASS[pass]

    return alpha * opacity
  }

  protected override isLeftOut(index: number): boolean {
    const { filterRange } = this.options

    return filterRange !== undefined && !this.values.isWithin(index, filterRange)
  }

  protected writeChanges(frame: PlotFrame3D): void {
    const { buffers, series, positions, options, colors } = this
    const { length } = series
    const isReplaced = buffers.reserve(series.capacity ?? length)
    const all = { from: series.firstIndex, to: series.endIndex }
    const changed = positions.update(series, frame)
    const moved = isReplaced ? all : changed

    this.mesh.geometry = buffers.geometry
    this.others.geometry = buffers.geometry
    if (moved !== null) {
      positions.write(buffers.floats('center'), series, moved)
      this.commit(moved, ['center'])
    }

    // Sizes follow the order of the points, which moves on as a stream forgets the oldest
    const isResized = options.sizes !== this.writtenSizes
    const sized = isResized || (options.sizes !== undefined && moved !== null) ? all : moved

    if (sized !== null) {
      this.writeSizes(sized)
      this.commit(sized, ['size'])
    }

    this.writeValues(moved)
    const colored = colors.write(buffers.colors('color'), series, { options, range: moved, readColor: frame.readColor })

    if (colored !== null) this.commit(colored, ['color'])
  }

  /** Sends the numbers that points are filtered by: those just written, or all of them. */
  protected writeValues(moved: PointRange | null): void {
    const { series, buffers, values, places, options } = this

    if (options.filterRange === undefined) return

    if (this.heights?.series !== series) this.heights = new PointHeights(series)

    const isOther = values.follow(this.heights, options.values, buffers.floats('value'))

    if (!isOther && moved === null) return

    // A list of values moves on as a stream forgets the oldest
    const isWhole = isOther || options.values !== undefined || moved!.to - moved!.from >= series.length
    const range = isWhole ? { from: series.firstIndex, to: series.endIndex } : moved!

    if (isWhole) values.chooseOrigin({ ...range, places })

    values.write({ ...range, places })
    this.commit(range, ['value'])
  }

  /** Sends points to the GPU in one part, or two when a stream's room starts over between them. */
  protected commit({ from, to }: PointRange, names: readonly string[]): void {
    const { buffers, series } = this
    const count = series.length

    if (to - from >= count) {
      buffers.commit(count, names)

      return
    }

    const first = series.getSlot(from)
    const untilEnd = Math.min(to - from, (series.capacity ?? count) - first)

    buffers.commitPart(count, first, untilEnd, names)
    buffers.commitPart(count, 0, to - from - untilEnd, names)
  }

  /** Shaders make no promise about NaN, so the symbol of a missing point gets no area. */
  protected writeSizes({ from, to }: PointRange): void {
    const { series, buffers } = this
    const { sizes } = this.options
    const centers = buffers.floats('center')
    const target = buffers.floats('size')

    if (sizes !== undefined && sizes.length < series.length) {
      throw new Error(`Scatter3DMark: give a size per point: ${series.length}, not ${sizes.length}.`)
    }

    for (let index = from; index < to; index++) {
      const slot = series.getSlot(index)
      const isGap = Number.isNaN(centers[slot * 3]! + centers[slot * 3 + 1]! + centers[slot * 3 + 2]!)

      target[slot] = isGap ? NO_SIZE : (sizes?.[index - series.firstIndex] ?? 1)
    }

    this.writtenSizes = sizes
  }
}
