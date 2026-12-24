import type { NumberList, Scale } from '@plotkit/core'

import { applyFrame } from '../nodes/applyFrame.js'
import type { PlotFrame } from '../PlotFrame.js'
import { Mark, type MarkExtent, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { StrokeMesh, type StrokeStyle } from './StrokeMesh.js'
import type { MarkSwatch } from './markColors.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The two ends of each segment. An end left out is the same as the start: `{ x, y, toY }` is upright. */
export interface SegmentData {
  readonly x: NumberList
  readonly y: NumberList
  readonly toX?: NumberList
  readonly toY?: NumberList
}

/** The options of a `SegmentMark`. */
export interface SegmentMarkOptions extends ViewedMarkOptions, StrokeStyle, MovingMarkOptions {
  /** Read once: pass another object after a change. A NaN leaves its segment out. */
  data: SegmentData
}

/**
 * Separate straight lines, each from one point to another: wicks, whiskers, arrows' shafts, the stems of a lollipop chart.
 *
 * @example
 * ```ts
 * import { Plot, SegmentMark } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 4], y: [0, 10] })
 * plot.add(new SegmentMark({ data: { x: [1, 2, 3], y: [0, 0, 0], toY: [4, 9, 6] }, stroke: '#38bdf8', width: 2 }))
 * ```
 */
export class SegmentMark extends Mark<SegmentMarkOptions> {
  protected readonly mesh = new StrokeMesh()
  protected written: { data: SegmentData; xScale: Scale; yScale: Scale } | null = null
  protected originX = 0
  protected originY = 0

  constructor(options: SegmentMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<SegmentMarkOptions> {
    return { data: 'columns' }
  }

  override readExtent(): MarkExtent {
    const { x, y, toX = x, toY = y } = this.options.data

    return { x: findRange(x, toX), y: findRange(y, toY) }
  }

  override get swatch(): MarkSwatch {
    return { shape: 'line', color: this.options.stroke }
  }

  override update(frame: PlotFrame): void {
    const { data, xView: x = frame.x, yView: y = frame.y } = this.options
    const { mesh, written } = this

    if (written?.data !== data || written.xScale !== x.scale || written.yScale !== y.scale) {
      this.written = { data, xScale: x.scale, yScale: y.scale }
      this.writeSegments(data, x.scale, y.scale)
    }

    mesh.setStyle(this.options, frame, true)
    applyFrame(mesh, frame, { x, y, originX: this.originX, originY: this.originY })
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.xView, this.options.yView]
  }

  protected writeSegments({ x, y, toX = x, toY = y }: SegmentData, xScale: Scale, yScale: Scale): void {
    const ends: number[] = []

    this.originX = readOrigin(x, xScale)
    this.originY = readOrigin(y, yScale)
    for (let i = 0; i < x.length; i++) {
      const fromX = xScale.forward(x[i]!) - this.originX
      const fromY = yScale.forward(y[i]!) - this.originY
      const untilX = xScale.forward(toX[i]!) - this.originX
      const untilY = yScale.forward(toY[i]!) - this.originY

      if (Number.isFinite(fromX + fromY + untilX + untilY)) ends.push(fromX, fromY, untilX, untilY)
    }

    this.mesh.writeSeparateLines(ends)
  }
}

/** The position of the first value that has one: dates keep their precision as offsets from it. */
const readOrigin = (values: NumberList, scale: Scale): number => {
  for (let i = 0; i < values.length; i++) {
    const position = scale.forward(values[i]!)

    if (Number.isFinite(position)) return position
  }

  return 0
}

/**
 * The lowest and highest of several lists of values, or null without any.
 *
 * @example
 *
 * @internal
 */
const findRange = (...lists: NumberList[]): readonly [low: number, high: number] | null => {
  let low = Infinity
  let high = -Infinity

  for (const values of lists) {
    for (let i = 0; i < values.length; i++) {
      const value = values[i]!

      if (value < low) low = value

      if (value > high) high = value
    }
  }

  return low <= high ? [low, high] : null
}
