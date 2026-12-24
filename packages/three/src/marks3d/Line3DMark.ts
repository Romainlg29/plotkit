import type { PointData } from '@plotkit/core'

import type { MarkOptions } from '../marks/Mark.js'
import { applyFrame3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import type { MarkHit } from './Mark3D.js'
import { PointMark3D } from './PointMark3D.js'
import { findPoint } from './PointPositions.js'
import { StrokeMesh3D } from './StrokeMesh3D.js'
import type { MarkSwatch } from '../marks/markColors.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `Line3DMark`. */
export interface Line3DMarkOptions extends MarkOptions, MovingMarkOptions {
  /** The points to go through, in order: `{ x, y, z }`, `[x, y, z]` triples, or a `PointSeries`. A NaN breaks the line. */
  data: PointData
  /** Any CSS colour. Default: the plot's ink. */
  stroke?: string
  /** In pixels, as wide near as far. Default: 2. */
  width?: number
  /** Default: 1. */
  opacity?: number
  /** Joins the last point to the first. Default: false. */
  closed?: boolean
}

/**
 * A line through points of space, such as a path or an orbit. Turning the plot moves it on the GPU; new points write it again.
 *
 * @example
 * ```ts
 * import { Line3DMark, Plot3D } from '@plotkit/three'
 * const turns = Array.from({ length: 200 }, (_value, i) => [Math.cos(i / 10), Math.sin(i / 10), i] as const)
 * const plot = new Plot3D().add(new Line3DMark({ data: turns, stroke: 'tomato', width: 3 }))
 * ```
 */
export class Line3DMark extends PointMark3D<Line3DMarkOptions> {
  protected readonly mesh = new StrokeMesh3D()
  /** By slot, as the series stores them; and in order, as a line goes through them. */
  protected slots = new Float32Array(0)
  protected line = new Float32Array(0)
  protected isStale = true

  constructor(options: Line3DMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<Line3DMarkOptions> {
    return { data: 'points' }
  }

  override findHit(xPixels: number, yPixels: number, frame: PlotFrame3D): MarkHit | null {
    const { series, slots, positions, options } = this

    return findPoint({ series, positions: slots, origin: positions.origin }, { x: xPixels, y: yPixels, touching: options.width ?? 2 }, frame)
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected override optionsChanged(): void {
    this.isStale = true
  }

  override get swatch(): MarkSwatch {
    return { shape: 'line', color: this.options.stroke }
  }

  protected override draw(frame: PlotFrame3D): void {
    const { mesh, positions, options } = this
    const { stroke, width = 2, opacity } = options

    this.writeChanges(frame)
    const [originX, originY, originZ] = positions.origin

    applyFrame3D(mesh, frame, { originX, originY, originZ })
    mesh.setStyle({ width, ...(stroke === undefined ? {} : { stroke }), ...(opacity === undefined ? {} : { opacity }) }, frame, true)
  }

  protected writeChanges(frame: PlotFrame3D): void {
    const { series, positions, options } = this
    const needed = (series.capacity ?? series.length) * 3
    const changed = positions.update(series, frame)

    if (this.slots.length < needed) {
      this.slots = new Float32Array(needed)
      positions.write(this.slots, series, { from: series.firstIndex, to: series.endIndex })
    } else if (changed !== null) positions.write(this.slots, series, changed)
    else if (!this.isStale) return

    const first = series.getSlot(series.firstIndex)
    let points = this.slots

    if (first > 0) {
      // A stream that started over: its oldest points come first again
      if (this.line.length < needed) this.line = new Float32Array(needed)

      this.line.set(this.slots.subarray(first * 3, needed))
      this.line.set(this.slots.subarray(0, first * 3), needed - first * 3)
      points = this.line
    }

    this.mesh.writeLine(points, series.length, options.closed === true)
    this.isStale = false
  }
}
