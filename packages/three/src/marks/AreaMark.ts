import { type AxisView, BandWindow, type Domain, type NumberList, type SampleData, type SampleSeries, SeriesWindow, toSampleSeries } from '@plotkit/core'

import { readAreaMaterial } from '../materials/areaMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame } from '../PlotFrame.js'
import { type Curve, CurvePoints, type DrawnPoints } from './CurvePoints.js'
import { readDevicePixels } from './frameSize.js'
import { Mark, type MarkExtent, type Subscribable, type ViewedMarkOptions, type PlotPlace } from './Mark.js'
import { type ReadableParts, readSamples, readSpan } from './readableParts.js'
import { findSamplesInside } from './findInside.js'
import type { PixelOutline } from './PixelOutline.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of an `AreaMark`. */
export interface AreaMarkOptions extends ViewedMarkOptions, MovingMarkOptions {
  /** The samples, in ascending x. Arrays are read in place; a NaN leaves a gap. */
  data: SampleData
  /** The y the area reaches down (or up) to; a list has one per sample, for a band or a stack. Default: 0, or the start of the y view where 0 has no place. */
  base?: number | NumberList
  /** What is read out for each, where its end is not its value, as in a stack. Default: its end, or both ends when it has a base of its own. */
  values?: NumberList
  /** `'step'` holds each value until the next, `'smooth'` rounds the corners without passing the samples. Default: `'linear'`. */
  curve?: Curve
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** Default: 0.25. */
  opacity?: number
  /** The opacity at the base, for a fade from the far edge of the plot. Default: `opacity`. */
  baseOpacity?: number
}

/**
 * The surface between samples and a base value. Draw a `LineMark` on the same data for its edge: they share its samples.
 *
 * @example
 * ```ts
 * import { AreaMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 3], y: [0, 10] })
 * plot.add(new AreaMark({ data: [2, 8, 3, 9], fill: '#38bdf8', opacity: 0.4, baseOpacity: 0 }))
 * ```
 */
export class AreaMark extends Mark<AreaMarkOptions> {
  protected readonly buffers = new InstanceBuffers([
    { name: 'segment', kind: 'vec4' },
    { name: 'segmentBase', kind: 'vec2' },
  ])

  protected readonly mesh = new PlotMesh(this.buffers.geometry, readAreaMaterial())
  protected readonly surface = new SeriesWindow()
  /** In place of `surface` when each sample has a base of its own. */
  protected readonly band = new BandWindow()
  protected readonly curvePoints = new CurvePoints()
  protected isStale = true

  constructor(options: AreaMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<AreaMarkOptions> {
    return { data: 'samples', base: 'numbers' }
  }

  protected override readEntry(name: keyof AreaMarkOptions): number | NumberList | null {
    return name === 'data' ? (this.options.base ?? 0) : null
  }

  /** The samples drawn. */
  get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  override readExtent(): MarkExtent {
    const { series } = this
    const { base = 0 } = this.options

    return { x: series.readXRange(), y: widenRange(series.readYRange(), typeof base === 'number' ? [base, base] : toSampleSeries(base).readYRange()) }
  }

  override readParts(): ReadableParts {
    const { base, values } = this.options

    return readSamples(this.series, (index, x, y) => ({ x, y, ...readSpan({ index, end: y, base, values }) }))
  }

  override findInside(outline: PixelOutline, frame: PlotFrame): readonly number[] {
    return findSamplesInside(this.series, outline, this.placeIn(frame))
  }

  override findPart({ x, y }: PlotPlace): number | null {
    const { series } = this
    const { base = 0 } = this.options
    const after = series.sorted ? series.findIndexAt(x) : series.endIndex

    if (after >= series.endIndex || (after === series.firstIndex && series.getX(after) !== x)) return null

    const before = Math.max(series.firstIndex, after - 1)
    const [start, end] = [series.getX(before), series.getX(after)]
    const part = end === start ? 1 : (x - start) / (end - start)
    const mix = (first: number, second: number): number => first + (second - first) * part
    const top = mix(series.getY(before), series.getY(after))
    const bottom = typeof base === 'number' ? base : mix(base[before - series.firstIndex]!, base[after - series.firstIndex]!)

    if (!(y >= Math.min(top, bottom) && y <= Math.max(top, bottom))) return null

    return part < 0.5 ? before : after
  }

  override update(frame: PlotFrame): void {
    const { xView: x = frame.x, yView: y = frame.y, base = 0, curve = 'linear' } = this.options
    const { series, surface, band } = this
    const request = { series, x, y, pixels: readDevicePixels(frame) }
    const isBand = typeof base !== 'number'
    const isRewritten = isBand ? band.updateBand({ ...request, base: toSampleSeries(base) }) : surface.update(request)
    const window = isBand ? band : surface

    if (isRewritten || this.isStale) {
      const drawn = { points: window.points, count: window.count, bases: isBand ? band.bases : null }

      this.writeSegments(series.sorted ? this.curvePoints.bend(drawn, curve, request.pixels) : drawn)
      this.isStale = false
    }

    applyFrame(this.mesh, frame, { x, y, originX: window.originX, originY: window.originY })
    this.setStyle(frame, readBasePosition(y, isBand ? 0 : base) - window.originY, isBand)
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series, this.options.xView, this.options.yView]
  }

  protected override optionsChanged(): void {
    this.isStale = true
  }

  /** `base` is less the origin of the y written. */
  protected setStyle(frame: PlotFrame, base: number, isBand: boolean): void {
    const { mesh } = this
    const { fill = frame.ink, opacity = 0.25, baseOpacity = opacity } = this.options
    const [red, green, blue, alpha] = frame.readColor(fill)
    const basePixels = base * mesh.projection.z + mesh.projection.w
    const furthestPixels = Math.max(Math.abs(basePixels - frame.top), Math.abs(basePixels - frame.bottom))

    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.set(base, alpha * baseOpacity, furthestPixels, isBand ? 1 : 0)
  }

  /** @hot */
  protected writeSegments({ points, count, bases }: DrawnPoints): void {
    this.buffers.reserve(count)
    this.mesh.geometry = this.buffers.geometry
    const segments = this.buffers.floats('segment')
    const segmentBases = this.buffers.floats('segmentBase')
    let written = 0

    for (let i = 0; i + 1 < count; i++) {
      const fromY = points[i * 2 + 1]!
      const toY = points[i * 2 + 3]!

      if (Number.isNaN(fromY) || Number.isNaN(toY)) continue

      if (bases !== null) {
        segmentBases[written * 2] = bases[i]!
        segmentBases[written * 2 + 1] = bases[i + 1]!
      }

      segments[written * 4] = points[i * 2]!
      segments[written * 4 + 1] = fromY
      segments[written * 4 + 2] = points[i * 2 + 2]!
      segments[written * 4 + 3] = toY
      written++
    }

    this.buffers.commit(written, bases === null ? SEGMENT_ONLY : undefined)
    this.mesh.visible = written > 0
  }
}

const SEGMENT_ONLY = ['segment'] as const

/**
 * A range that also holds another.
 *
 * @example
 *
 * @internal
 */
export const widenRange = (range: Domain | null, other: Domain | null): Domain | null => {
  if (range === null || other === null) return range ?? other

  return [Math.min(range[0], other[0]), Math.max(range[1], other[1])]
}

/**
 * Where a base value lies on the y scale's line: the start of the view where the scale has no place for it. @internal
 * @example
 *
 * @internal
 */
export const readBasePosition = (y: AxisView, base = 0): number => {
  const position = y.scale.forward(base)

  return Number.isFinite(position) ? position : y.startPosition
}
