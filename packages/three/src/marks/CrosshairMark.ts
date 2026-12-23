import type { Cursor } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { addArc, placeFraction, snapToPixel } from './framePosition.js'
import { Mark, type MarkOptions, type Subscribable } from './Mark.js'
import { StrokeMesh, type StrokeStyle } from './StrokeMesh.js'

/** The options of a `CrosshairMark`. */
export interface CrosshairMarkOptions extends MarkOptions, StrokeStyle {
  /** What it follows. Default: the plot's own cursor. */
  cursor?: Cursor
  /** Default: `'both'`. The y line shows only on the plot under the pointer. */
  lines?: 'both' | 'x' | 'y'
}

/**
 * Lines through the value under the pointer. On plots that share a cursor, the x line shows on all of them.
 *
 * @example
 * ```ts
 * import { CrosshairMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 10], y: [0, 10] })
 * plot.add(new CrosshairMark({ lines: 'x' }))
 * ```
 */
export class CrosshairMark extends Mark<CrosshairMarkOptions> {
  protected readonly mesh = new StrokeMesh()

  constructor(options: CrosshairMarkOptions = {}) {
    super(options)
    this.add(this.mesh)
  }

  override update(frame: PlotFrame): void {
    const { opacity = 0.5, width = 1 } = this.options
    const ends = this.listLines(frame)

    if (frame.polar === null) for (let i = 0; i < ends.length; i += 4) snapLine(ends, i, frame.pixelRatio)

    this.mesh.drawPixelLines(ends, { ...this.options, opacity, width }, frame)
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.readCursor()]
  }

  protected listLines(frame: PlotFrame): number[] {
    const cursor = this.readCursor()
    const ends: number[] = []

    if (cursor?.active !== true) return ends

    const { lines = 'both' } = this.options
    const across = frame.x.toFraction(cursor.x)
    const up = frame.y.toFraction(cursor.y)
    const isPointedAt = cursor.source === null || cursor.source === this.parent

    if (lines !== 'y' && across >= 0 && across <= 1) ends.push(...placeFraction(frame, across, 0), ...placeFraction(frame, across, 1))

    if (lines === 'x' || !isPointedAt || up < 0 || up > 1) return ends

    if (frame.polar === null) ends.push(...placeFraction(frame, 0, up), ...placeFraction(frame, 1, up))
    else addArc(ends, frame, up)

    return ends
  }

  protected readCursor(): Cursor | undefined {
    return this.options.cursor ?? this.host?.cursor
  }
}

/** Only across the line: along it, its ends stay on the area's edges. */
const snapLine = (ends: number[], start: number, pixelRatio: number): void => {
  const axis = ends[start] === ends[start + 2] ? 0 : 1
  const snapped = snapToPixel(ends[start + axis]!, pixelRatio)

  ends[start + axis] = snapped
  ends[start + 2 + axis] = snapped
}
