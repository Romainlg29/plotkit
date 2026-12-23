import { toSampleSeries, type AxisView, type SampleData, type SampleSeries, type Scale } from '@plotkit/core'

import { readBoxMaterial } from '../materials/boxMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { ColorReader, PlotFrame } from '../PlotFrame.js'
import { readBasePosition } from './AreaMark.js'
import { Mark, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { type SampleColors, writeColors } from './pointColors.js'

/** The options of a `BarMark`. */
export interface BarMarkOptions extends ViewedMarkOptions {
  /** The middle and the height of each bar. Arrays are read in place. */
  data: SampleData
  /** How wide a bar is, in x values. Default: 0.8 of the smallest step between two bars. */
  barWidth?: number
  /** Moves every bar, in x values: for bars side by side. Default: 0. */
  offset?: number
  /** The y bars start from. Default: 0, or the start of the y view where 0 has no place. */
  base?: number
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** A colour per bar, in place of `fill`. */
  fills?: SampleColors
  /** Default: 1. */
  opacity?: number
  /** Rounds the corners away from the base, in pixels. Default: 0. */
  cornerRadius?: number
}

const findSmallestStep = (series: SampleSeries): number => {
  let smallest = Infinity

  for (let index = series.firstIndex + 1; index < series.endIndex; index++) {
    const step = Math.abs(series.getX(index) - series.getX(index - 1))

    if (step > 0 && step < smallest) smallest = step
  }

  return Number.isFinite(smallest) ? smallest : 1
}

/**
 * A bar from a base value to each sample.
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
  /** What the bars were written for: other data, options or scales write them again. */
  protected written: { series: SampleSeries; version: number; xScale: Scale; yScale: Scale; basePosition: number; readColor: ColorReader } | null = null
  protected originX = 0

  constructor(options: BarMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  /** The samples drawn. */
  get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  override update(frame: PlotFrame): void {
    const { mesh, options } = this
    const { x = frame.x, y = frame.y, fill = frame.ink, fills, opacity = 1, cornerRadius = 0 } = options
    const [red, green, blue, alpha] = fills === undefined ? frame.readColor(fill) : ([1, 1, 1, 1] as const)

    this.writeBars(x, y, frame.readColor)
    applyFrame(mesh, frame, { x, y, originX: this.originX })
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.set(cornerRadius, 1, 0, 0)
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

  protected writeBars(x: AxisView, y: AxisView, readColor: ColorReader): void {
    const { series, written } = this
    const basePosition = readBasePosition(y, this.options.base)
    const isCurrent =
      written?.series === series &&
      written.version === series.version &&
      written.xScale === x.scale &&
      written.yScale === y.scale &&
      written.basePosition === basePosition &&
      written.readColor === readColor

    if (isCurrent) return

    const { barWidth = findSmallestStep(series) * 0.8, offset = 0 } = this.options

    this.written = { series, version: series.version, xScale: x.scale, yScale: y.scale, basePosition, readColor }
    this.originX = series.length === 0 ? 0 : x.scale.forward(series.getX(series.firstIndex))
    if (!Number.isFinite(this.originX)) this.originX = 0

    this.buffers.reserve(series.length)
    this.mesh.geometry = this.buffers.geometry
    const corners = this.buffers.floats('corners')

    for (let i = 0; i < series.length; i++) {
      const middle = series.getX(series.firstIndex + i) + offset
      const top = y.scale.forward(series.getY(series.firstIndex + i))

      corners[i * 4] = x.scale.forward(middle - barWidth / 2) - this.originX
      corners[i * 4 + 1] = basePosition
      corners[i * 4 + 2] = x.scale.forward(middle + barWidth / 2) - this.originX
      corners[i * 4 + 3] = Number.isNaN(top) ? basePosition : top
    }

    writeColors(this.buffers.colors('color'), this.options.fills, { count: series.length, first: 0 }, readColor)
    this.buffers.commit(series.length)
    this.mesh.visible = series.length > 0
  }
}
