import { SeriesWindow, toSampleSeries, type NumberList, type SampleData, type SampleSeries } from '@plotkit/core'

import { readPointMaterial } from '../materials/pointMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { ColorReader, PlotFrame } from '../PlotFrame.js'
import { readDevicePixels } from './frameSize.js'
import { Mark, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { type SampleColors, writeColors } from './pointColors.js'

/** The shape drawn at each sample. */
export type ScatterSymbol = 'circle' | 'square' | 'diamond'

/** The options of a `ScatterMark`. */
export interface ScatterMarkOptions extends ViewedMarkOptions {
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
  /** Default: 1. */
  opacity?: number
  /** The outline's colour. Default: no outline. */
  stroke?: string
  /** In pixels. Default: 1 with a `stroke`. */
  strokeWidth?: number
}

const SYMBOLS = { circle: 0, square: 1, diamond: 2 } as const

/**
 * A symbol at each sample. Panning and zooming move them on the GPU, so a million stay smooth.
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
  ])

  protected readonly mesh = new PlotMesh(this.buffers.geometry, readPointMaterial())
  protected readonly window = new SeriesWindow()
  protected writtenSizes: NumberList | undefined
  protected writtenFills: SampleColors | undefined
  /** Another one when the page's theme changed, and with it what a CSS variable means. */
  protected writtenReader: ColorReader | null = null

  constructor(options: ScatterMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  /** The samples drawn. */
  get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  override update(frame: PlotFrame): void {
    const { options, mesh, window } = this
    const { x = frame.x, y = frame.y, radius = 3, symbol = 'circle', fills, fill = frame.ink, opacity = 1, stroke } = options
    const isRewritten = window.update({ series: this.series, x, y, pixels: readDevicePixels(frame), keepsAll: true })

    if (isRewritten || options.sizes !== this.writtenSizes || fills !== this.writtenFills || frame.readColor !== this.writtenReader) {
      this.writeSamples(frame.readColor)
    }

    const [red, green, blue, alpha] = fills === undefined ? frame.readColor(fill) : WHITE

    applyFrame(mesh, frame, { x, y, originX: window.originX, originY: window.originY })
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.set(radius, SYMBOLS[symbol], stroke === undefined ? 0 : (options.strokeWidth ?? 1), 0)
    if (stroke !== undefined) mesh.detail.set(...frame.readColor(stroke))
  }

  /** The number of the sample drawn closest to a point of the plot in pixels, within `reach` of it; null when there is none. */
  findAt(xPixels: number, yPixels: number, reach = 12): number | null {
    const { series, mesh, window } = this
    const { projection, polar } = mesh
    let closest: number | null = null
    let shortest = reach * reach

    for (let i = 0; i < window.count; i++) {
      let x = window.points[i * 2]! * projection.x + projection.y
      let y = window.points[i * 2 + 1]! * projection.z + projection.w

      if (polar.z > 0) [x, y] = [polar.x + Math.cos(x) * y, polar.y + Math.sin(x) * y]

      const distance = (x - xPixels) ** 2 + (y - yPixels) ** 2

      if (distance > shortest) continue

      shortest = distance
      closest = series.firstIndex + i
    }

    return closest
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series, this.options.x, this.options.y]
  }

  protected writeSamples(readColor: ColorReader): void {
    const { points, count } = this.window
    const { sizes, fills } = this.options

    if (sizes !== undefined && sizes.length < count) throw new Error(`ScatterMark: give a size per sample: ${count}, not ${sizes.length}.`)

    this.buffers.reserve(count)
    this.mesh.geometry = this.buffers.geometry
    const centers = this.buffers.floats('center')
    const sizeTarget = this.buffers.floats('size')

    centers.set(points.subarray(0, count * 2))
    for (let i = 0; i < count; i++) sizeTarget[i] = sizes === undefined ? 1 : sizes[i]!

    writeColors(this.buffers.colors('color'), fills, count, readColor)
    for (let i = 0; i < count; i++) {
      if (!Number.isNaN(centers[i * 2 + 1]!) && !Number.isNaN(centers[i * 2]!)) continue

      // Shaders make no promise about NaN: out of every view instead
      centers[i * 2] = 0
      centers[i * 2 + 1] = 0
      sizeTarget[i] = 0
      this.buffers.colors('color')[i * 4 + 3] = 0
    }

    this.buffers.commit(count)
    this.mesh.visible = count > 0
    this.writtenSizes = sizes
    this.writtenFills = fills
    this.writtenReader = readColor
  }
}

const WHITE = [1, 1, 1, 1] as const
