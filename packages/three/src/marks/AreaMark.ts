import { SeriesWindow, toSampleSeries, type AxisView, type SampleData, type SampleSeries } from '@plotkit/core'

import { readAreaMaterial } from '../materials/areaMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame } from '../PlotFrame.js'
import { readDevicePixels } from './frameSize.js'
import { Mark, type Subscribable, type ViewedMarkOptions } from './Mark.js'

/** The options of an `AreaMark`. */
export interface AreaMarkOptions extends ViewedMarkOptions {
  /** The samples, in ascending x. Arrays are read in place; a NaN leaves a gap. */
  data: SampleData
  /** The y the area reaches down (or up) to. Default: 0, or the start of the y view where 0 has no place. */
  base?: number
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
  protected readonly buffers = new InstanceBuffers([{ name: 'segment', kind: 'vec4' }])
  protected readonly mesh = new PlotMesh(this.buffers.geometry, readAreaMaterial())
  protected readonly window = new SeriesWindow()

  constructor(options: AreaMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  /** The samples drawn. */
  get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  override update(frame: PlotFrame): void {
    const { options, mesh, window } = this
    const { x = frame.x, y = frame.y, fill = frame.ink, opacity = 0.25, baseOpacity = opacity } = options

    if (window.update({ series: this.series, x, y, pixels: readDevicePixels(frame) })) this.writeSegments()

    const base = readBasePosition(y, options.base)
    const [red, green, blue, alpha] = frame.readColor(fill)

    applyFrame(mesh, frame, { x, y, originX: window.originX, originY: window.originY })
    const basePixels = (base - window.originY) * mesh.projection.z + mesh.projection.w

    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.set(base - window.originY, alpha * baseOpacity, Math.max(Math.abs(basePixels - frame.top), Math.abs(basePixels - frame.bottom)), 0)
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series, this.options.x, this.options.y]
  }

  /** @hot */
  protected writeSegments(): void {
    const { points, count } = this.window

    this.buffers.reserve(count)
    this.mesh.geometry = this.buffers.geometry
    const segments = this.buffers.floats('segment')
    let written = 0

    for (let i = 0; i + 1 < count; i++) {
      const fromY = points[i * 2 + 1]!
      const toY = points[i * 2 + 3]!

      if (Number.isNaN(fromY) || Number.isNaN(toY)) continue

      segments[written * 4] = points[i * 2]!
      segments[written * 4 + 1] = fromY
      segments[written * 4 + 2] = points[i * 2 + 2]!
      segments[written * 4 + 3] = toY
      written++
    }

    this.buffers.commit(written)
    this.mesh.visible = written > 0
  }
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
