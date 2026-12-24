import type { Domain } from '@plotkit/core'

import { readBoxMaterial } from '../materials/boxMaterial.js'
import { applyPixelFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame } from '../PlotFrame.js'
import { Mark, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `BandMark`. */
export interface BandMarkOptions extends ViewedMarkOptions, MovingMarkOptions {
  /** From one x to another. Default: the whole width. */
  x?: Domain
  /** From one y to another. Default: the whole height. */
  y?: Domain
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** Default: 0.12. */
  opacity?: number
  /** Rounds the corners, in pixels. Default: 0. */
  cornerRadius?: number
}

/** Far enough outside to be out of sight, near enough for the shader's precision. */
const OUTSIDE_PIXELS = 100

/**
 * A shaded range of x, of y, or both: a rectangle. For cartesian plots.
 *
 * @example
 * ```ts
 * import { BandMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 24], y: [0, 40] })
 * plot.add(new BandMark({ x: [9, 17], fill: 'gold' }), new BandMark({ y: [18, 22], fill: 'green' }))
 * ```
 */
export class BandMark extends Mark<BandMarkOptions> {
  protected readonly buffers = new InstanceBuffers([
    { name: 'corners', kind: 'vec4' },
    { name: 'color', kind: 'color' },
  ])

  protected readonly mesh = new PlotMesh(this.buffers.geometry, readBoxMaterial())

  constructor(options: BandMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<BandMarkOptions> {
    return { x: 'numbers', y: 'numbers' }
  }

  override update(frame: PlotFrame): void {
    const { x, y, xView = frame.x, yView = frame.y, fill = frame.ink, opacity = 0.12, cornerRadius = 0 } = this.options
    const { left, right, top, bottom } = frame
    const [red, green, blue, alpha] = frame.readColor(fill)
    const limit = (pixels: number, low: number, high: number): number => Math.min(high + OUTSIDE_PIXELS, Math.max(low - OUTSIDE_PIXELS, pixels))
    const placeX = (value: number): number => limit(left + xView.toFraction(value) * (right - left), left, right)
    const placeY = (value: number): number => limit(bottom - yView.toFraction(value) * (bottom - top), top, bottom)
    const corners = [
      x === undefined ? left - OUTSIDE_PIXELS : placeX(x[0]),
      y === undefined ? top - OUTSIDE_PIXELS : placeY(y[0]),
      x === undefined ? right + OUTSIDE_PIXELS : placeX(x[1]),
      y === undefined ? bottom + OUTSIDE_PIXELS : placeY(y[1]),
    ]

    this.mesh.visible = corners.every(position => Number.isFinite(position))
    if (!this.mesh.visible) return

    this.buffers.floats('corners').set(corners)
    this.buffers.commit(1)
    applyPixelFrame(this.mesh, frame)
    this.mesh.paint.set(red, green, blue, alpha * opacity)
    this.mesh.style.x = cornerRadius
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.xView, this.options.yView]
  }
}
