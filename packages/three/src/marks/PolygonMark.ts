import { toSampleSeries, type SampleData, type SampleSeries, type Scale } from '@plotkit/core'
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three'

import { readPolygonMaterial } from '../materials/polygonMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame } from '../PlotFrame.js'
import { Mark, type Subscribable, type ViewedMarkOptions } from './Mark.js'

/** The options of a `PolygonMark`. */
export interface PolygonMarkOptions extends ViewedMarkOptions {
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
export class PolygonMark extends Mark<PolygonMarkOptions> {
  protected readonly mesh = new PlotMesh(new BufferGeometry(), readPolygonMaterial())
  protected written: { series: SampleSeries; version: number; xScale: Scale; yScale: Scale } | null = null
  protected readonly origin = new Vector2()

  constructor(options: PolygonMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  /** The corners. */
  get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  override update(frame: PlotFrame): void {
    const { x = frame.x, y = frame.y, fill = frame.ink, opacity = 1 } = this.options
    const { series, written, mesh } = this
    const [red, green, blue, alpha] = frame.readColor(fill)

    if (written?.series !== series || written.version !== series.version || written.xScale !== x.scale || written.yScale !== y.scale) {
      this.writeTriangles(series, x.scale, y.scale)
    }

    applyFrame(mesh, frame, { x, y, originX: this.origin.x, originY: this.origin.y })
    mesh.paint.set(red, green, blue, alpha * opacity)
  }

  override dispose(): void {
    super.dispose()
    this.mesh.geometry.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series, this.options.x, this.options.y]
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
    const triangles = corners.length < 3 ? [] : ShapeUtils.triangulateShape(corners, [])
    const positions = new Float32Array(triangles.length * 9)
    const edges = new Float32Array(triangles.length * 9)
    const isOutline = (from: number, to: number): boolean => Math.abs(from - to) === 1 || Math.abs(from - to) === corners.length - 1

    for (const [i, triangle] of triangles.entries()) {
      for (let k = 0; k < 3; k++) {
        const corner = corners[triangle[k]!]!

        positions.set([corner.x, corner.y, 0], (i * 3 + k) * 3)
        // How far each vertex is from the edge across from corner j
        for (let j = 0; j < 3; j++) {
          edges[(i * 3 + k) * 3 + j] = j === k || !isOutline(triangle[(j + 1) % 3]!, triangle[(j + 2) % 3]!) ? 1 : 0
        }
      }
    }

    this.mesh.geometry.dispose()
    this.mesh.geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(positions, 3)).setAttribute('edge', new BufferAttribute(edges, 3))
    this.mesh.visible = triangles.length > 0
  }
}
