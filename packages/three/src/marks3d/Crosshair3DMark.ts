import type { MarkOptions, Subscribable } from '../marks/Mark.js'
import { applyBox } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import { Mark3D } from './Mark3D.js'
import { StrokeMesh3D } from './StrokeMesh3D.js'

/** The options of a `Crosshair3DMark`. */
export interface Crosshair3DMarkOptions extends MarkOptions {
  /** Default: the plot's ink. */
  stroke?: string
  /** In pixels. Default: 1. */
  width?: number
  /** Default: 0.7. */
  opacity?: number
  /** The lengths of a dash and of the gap after it, in pixels. Default: `[4, 3]`. */
  dash?: readonly [dash: number, gap: number]
}

/**
 * Lines from what the reader points at to the floor and the two walls behind it, which show its values on the axes.
 *
 * @example
 * ```ts
 * import { Axes3DMark, Crosshair3DMark, Plot3D, Scatter3DMark } from '@plotkit/three'
 * const plot = new Plot3D()
 * plot.add(new Axes3DMark(), new Scatter3DMark({ data: [[1, 2, 3], [2, 1, 5]] }), new Crosshair3DMark())
 * ```
 */
export class Crosshair3DMark extends Mark3D<Crosshair3DMarkOptions> {
  protected readonly lines = new StrokeMesh3D()

  constructor(options: Crosshair3DMarkOptions = {}) {
    super(options)
    this.add(this.lines)
  }

  override dispose(): void {
    super.dispose()
    this.lines.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.host?.cursor]
  }

  protected override draw(frame: PlotFrame3D): void {
    const { host, lines, options } = this
    const { x, y, z, space } = frame
    const cursor = host?.cursor

    lines.visible = cursor?.active === true && !Number.isNaN(cursor.z)
    if (cursor === undefined || !lines.visible) return

    const place = [x.toFraction(cursor.x), y.toFraction(cursor.y), z.toFraction(cursor.z)] as const
    const ends = [0, 1, 2].flatMap(axis => {
      const wall = [...place]

      wall[axis] = space.toward[axis]! >= 0 ? 0 : 1

      return [...place, ...wall]
    })

    lines.writeSeparateLines(ends)
    lines.setStyle({ width: 1, opacity: 0.7, dash: [4, 3], ...options }, frame, false)
    applyBox(lines, frame)
  }
}
