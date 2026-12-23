import type { StrokeStyle } from '../marks/StrokeMesh.js'
import { readStroke3DMaterial } from '../materials/stroke3DMaterial.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'

const NAMES = ['pointBefore', 'pointStart', 'pointEnd', 'pointAfter'] as const
const NUMBERS_PER_LINE = 6

/** @hot */
const isGap = (points: Float32Array, index: number): boolean =>
  Number.isNaN(points[index * 3]!) || Number.isNaN(points[index * 3 + 1]!) || Number.isNaN(points[index * 3 + 2]!)

/** @hot */
const copyPoint = (points: Float32Array, from: number, target: Float32Array, to: number): void => {
  target[to * 3] = points[from * 3]!
  target[to * 3 + 1] = points[from * 3 + 1]!
  target[to * 3 + 2] = points[from * 3 + 2]!
}

/**
 * Lines through points of space, for the marks that draw some.
 *
 * @internal
 */
export class StrokeMesh3D extends PlotMesh3D {
  protected readonly buffers: InstanceBuffers

  constructor() {
    const buffers = new InstanceBuffers(NAMES.map(name => ({ name, kind: 'vec3' })))

    super(buffers.geometry, readStroke3DMaterial(true))
    this.buffers = buffers
  }

  /** `isSolid` lines hide what is behind them; the others never do, whatever their opacity. */
  setStyle({ stroke, width = 1.5, opacity = 1, dash }: Omit<StrokeStyle, 'dashOffset'>, frame: PlotFrame3D, isSolid: boolean): void {
    const [red, green, blue, alpha] = frame.readColor(stroke ?? frame.ink)

    this.material = readStroke3DMaterial(isSolid && opacity * alpha >= 1)
    this.paint.set(red, green, blue, alpha * opacity)
    this.style.set(width / 2, 0, dash?.[0] ?? 0, dash?.[1] ?? 0)
  }

  /** Draws a line through `count` points, x, y and z of each. A NaN breaks it. */
  writeLine(points: Float32Array, count: number, isClosed: boolean): void {
    const segments = Math.max(0, isClosed ? count : count - 1)

    this.buffers.reserve(segments)
    this.geometry = this.buffers.geometry
    this.finish(this.writeSegments(points, count, segments))
  }

  /** Draws separate lines, each from a point to another: six numbers per line. */
  writeSeparateLines(ends: readonly number[]): void {
    const count = ends.length / NUMBERS_PER_LINE

    this.buffers.reserve(count)
    this.geometry = this.buffers.geometry
    for (const [i, name] of NAMES.entries()) {
      const target = this.buffers.floats(name)
      // A line without neighbours repeats its own ends
      const offset = i < 2 ? 0 : 3

      for (let line = 0; line < count; line++) {
        for (let axis = 0; axis < 3; axis++) target[line * 3 + axis] = ends[line * NUMBERS_PER_LINE + offset + axis]!
      }
    }

    this.finish(count)
  }

  override dispose(): void {
    this.buffers.dispose()
  }

  /** Returns how many it wrote: none next to a gap. @hot */
  protected writeSegments(points: Float32Array, count: number, segments: number): number {
    const before = this.buffers.floats('pointBefore')
    const start = this.buffers.floats('pointStart')
    const end = this.buffers.floats('pointEnd')
    const after = this.buffers.floats('pointAfter')
    const isClosed = segments === count
    let written = 0

    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % count
      const previous = i > 0 ? i - 1 : count - 1
      const following = (i + 2) % count

      if (isGap(points, i) || isGap(points, next)) continue

      copyPoint(points, (i > 0 || isClosed) && !isGap(points, previous) ? previous : i, before, written)
      copyPoint(points, i, start, written)
      copyPoint(points, next, end, written)
      copyPoint(points, (i + 2 < count || isClosed) && !isGap(points, following) ? following : next, after, written)
      written++
    }

    return written
  }

  protected finish(count: number): void {
    this.buffers.commit(count)
    this.visible = count > 0
  }
}
