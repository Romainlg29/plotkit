import type { SampleData, SampleSeries, Scale } from '@plotkit/core'
import { BufferGeometry, Vector2 } from 'three'

import { readPolygonMaterial } from '../materials/polygonMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import { addTriangles, createTriangleGeometry, createTriangleLists } from '../nodes/triangulate.js'
import type { PlotFrame } from '../PlotFrame.js'
import type { ViewedMarkOptions } from './Mark.js'
import { SeriesMark } from './SeriesMark.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `PolygonMark`. */
export interface PolygonMarkOptions extends ViewedMarkOptions, MovingMarkOptions {
  /** The corners in order, without crossing edges. The last joins the first. */
  data: SampleData
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** Default: 1. */
  opacity?: number
}

/**
 * A filled shape. For its outline, draw a `LineMark` with `closed` on the same data.
 *
 * @example
 * ```ts
 * import { Plot, PolygonMark } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 10], y: [0, 10] })
 * plot.add(new PolygonMark({ data: [[1, 1], [9, 2], [5, 8]], fill: '#a78bfa' }))
 * ```
 */
export class PolygonMark extends SeriesMark<PolygonMarkOptions> {
  protected readonly mesh = new PlotMesh(new BufferGeometry(), readPolygonMaterial())
  protected written: { series: SampleSeries; version: number; xScale: Scale; yScale: Scale } | null = null
  protected readonly origin = new Vector2()

  constructor(options: PolygonMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<PolygonMarkOptions> {
    return { data: 'samples' }
  }

  override update(frame: PlotFrame): void {
    const { xView: x = frame.x, yView: y = frame.y, fill = frame.ink, opacity = 1 } = this.options
    const { series, written, mesh } = this
    const [red, green, blue, alpha] = frame.readColor(fill)

    if (written?.series !== series || written.version !== series.version || written.xScale !== x.scale || written.yScale !== y.scale) {
      this.writeTriangles(series, x.scale, y.scale)
    }

    applyFrame(mesh, frame, { x, y, originX: this.origin.x, originY: this.origin.y })
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.x = 1 / frame.pixelRatio
  }

  override dispose(): void {
    super.dispose()
    this.mesh.geometry.dispose()
  }

  protected writeTriangles(series: SampleSeries, xScale: Scale, yScale: Scale): void {
    const corners: Vector2[] = []

    for (let index = series.firstIndex; index < series.endIndex; index++) {
      corners.push(new Vector2(xScale.forward(series.getX(index)), yScale.forward(series.getY(index))))
    }

    this.written = { series, version: series.version, xScale, yScale }
    this.origin.copy(corners[0] ?? this.origin.set(0, 0))
    for (const corner of corners.slice(1)) corner.sub(this.origin)

    corners[0]?.set(0, 0)
    const lists = createTriangleLists()

    this.mesh.visible = addTriangles(lists, [corners]) > 0
    this.mesh.geometry.dispose()
    this.mesh.geometry = createTriangleGeometry(lists)
  }
}
