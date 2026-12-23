import { isMark3D, type MarkHit } from '../marks3d/Mark3D.js'
import type { PlotFrame, PlotFrame3D, PlotMargin } from '../PlotFrame.js'
import { Mark, type MarkExtent, type MarkHost, type MarkOptions, type MarkScales } from './Mark.js'
import { type ReadableParts } from './readableParts.js'

/**
 * A mark made of others, which paint as one: extend it for a chart type of your own. Make the parts in the constructor, give
 * them to `compose`, and pass new options on to them in `optionsChanged`. Made of 3D marks, it draws in a `Plot3D`.
 *
 * @example
 * ```ts
 * import { CompositeMark, LineMark, type MarkOptions, ScatterMark } from '@plotkit/three'
 * class DottedLineMark extends CompositeMark<MarkOptions & { data: number[]; color: string }> {
 *   protected readonly line = new LineMark({ data: this.options.data })
 *   protected readonly dots = new ScatterMark({ data: this.options.data })
 *   constructor(options: MarkOptions & { data: number[]; color: string }) {
 *     super(options)
 *     this.compose(this.line, this.dots)
 *   }
 *   protected override optionsChanged(): void {
 *     const { data, color } = this.options
 *     this.line.setOptions({ data, stroke: color })
 *     this.dots.setOptions({ data, fill: color })
 *   }
 * }
 * const mark = new DottedLineMark({ data: [1, 3, 2], color: 'tomato' })
 * ```
 */
export abstract class CompositeMark<Options extends MarkOptions = MarkOptions> extends Mark<Options> {
  protected readonly parts: Mark[] = []
  /** While a part is given new options by `update` itself, which must not ask for another frame. */
  protected isUpdating = false

  /** Whether it belongs in a 3D plot, as its parts then do. @internal */
  get isPlotMark3D(): boolean {
    return this.parts.length > 0 && this.parts.every(part => isMark3D(part))
  }

  /** Adds the parts, in the order they paint, and gives them their options. */
  protected compose(...parts: Mark[]): void {
    this.parts.push(...parts)
    this.add(...parts)
    this.optionsChanged()
  }

  override measure(frame: PlotFrame, margin: PlotMargin): void {
    for (const part of this.parts) part.measure(frame, margin)
  }

  override update(frame: PlotFrame): void {
    for (const part of this.parts) part.update(frame)
  }

  override readExtent(scales?: MarkScales): MarkExtent | null {
    let extent: MarkExtent | null = null

    for (const part of this.parts) {
      const next = part.readExtent(scales)

      if (next !== null) extent = extent === null ? next : joinExtents(extent, next)
    }

    return extent
  }

  /** Those of the first of its parts that has any. */
  override readParts(): ReadableParts | null {
    for (const part of this.parts) {
      const readable = part.visible ? part.readParts() : null

      if (readable !== null) return readable
    }

    return null
  }

  /** What its parts have at a point of a 3D plot: the nearest. */
  findHit(xPixels: number, yPixels: number, frame: PlotFrame3D): MarkHit | null {
    let nearest: MarkHit | null = null

    for (const part of this.parts) {
      const hit = isMark3D(part) && part.visible ? part.findHit(xPixels, yPixels, frame) : null

      if (hit !== null && (nearest === null || hit.depth > nearest.depth)) nearest = hit
    }

    return nearest
  }

  /** @internal */
  override connect(host: MarkHost): void {
    super.connect(host)
    const own: MarkHost = {
      get cursor() {
        return host.cursor
      },
      // A change of one part draws all of them; one that names no mark can move the whole plot
      invalidate: part => {
        if (!this.isUpdating) host.invalidate(part === undefined ? undefined : this)
      },
    }

    for (const part of this.parts) part.connect(own)
  }

  /** @internal */
  override disconnect(): void {
    super.disconnect()
    for (const part of this.parts) part.disconnect()
  }

  override dispose(): void {
    super.dispose()
    for (const part of this.parts) part.dispose()
  }
}

const joinRanges = (first: MarkExtent['x'], second: MarkExtent['x']): MarkExtent['x'] => {
  if (first === null || first === undefined) return second

  return second === null || second === undefined ? first : [Math.min(first[0], second[0]), Math.max(first[1], second[1])]
}

const joinExtents = (first: MarkExtent, second: MarkExtent): MarkExtent => ({
  ...second,
  ...first,
  x: joinRanges(first.x, second.x) ?? null,
  y: joinRanges(first.y, second.y) ?? null,
  z: joinRanges(first.z, second.z) ?? null,
})
