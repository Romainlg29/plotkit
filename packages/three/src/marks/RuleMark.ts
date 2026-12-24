import { applyPixelFrame } from '../nodes/applyFrame.js'
import type { PlotFrame } from '../PlotFrame.js'
import { placeFraction } from './framePosition.js'
import { Mark, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { StrokeMesh, type StrokeStyle } from './StrokeMesh.js'
import type { MarkSwatch } from './markColors.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `RuleMark`. */
export interface RuleMarkOptions extends ViewedMarkOptions, StrokeStyle, MovingMarkOptions {
  /** Draws a line across the plot at this x (from the centre out, in a polar plot). */
  x?: number
  /** Draws a line across the plot at this y (a circle, in a polar plot). */
  y?: number
}

const CIRCLE_POINTS = 181

/**
 * A line across the plot at one value: a threshold, a limit, now.
 *
 * @example
 * ```ts
 * import { Plot, RuleMark } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 24], y: [0, 40] })
 * plot.add(new RuleMark({ y: 30, stroke: 'tomato', dash: [6, 4] }))
 * ```
 */
export class RuleMark extends Mark<RuleMarkOptions> {
  protected readonly xMesh = new StrokeMesh()
  protected readonly yMesh = new StrokeMesh()
  protected readonly points = new Float32Array(CIRCLE_POINTS * 2)

  constructor(options: RuleMarkOptions) {
    super(options)
    this.add(this.xMesh, this.yMesh)
  }

  protected override get movingOptions(): MovingNames<RuleMarkOptions> {
    return { x: 'numbers', y: 'numbers' }
  }

  override get swatch(): MarkSwatch {
    return { shape: 'line', color: this.options.stroke }
  }

  override update(frame: PlotFrame): void {
    const { x, y, xView = frame.x, yView = frame.y } = this.options
    const across = x === undefined ? Number.NaN : xView.toFraction(x)
    const up = y === undefined ? Number.NaN : yView.toFraction(y)

    this.draw(this.xMesh, frame, across >= 0 && across <= 1 ? 2 : 0, i => placeFraction(frame, across, i))
    const steps = frame.polar === null ? 2 : CIRCLE_POINTS

    this.draw(this.yMesh, frame, up >= 0 && up <= 1 ? steps : 0, i => placeFraction(frame, i / (steps - 1), up))
  }

  override dispose(): void {
    super.dispose()
    this.xMesh.dispose()
    this.yMesh.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.xView, this.options.yView]
  }

  protected draw(mesh: StrokeMesh, frame: PlotFrame, count: number, place: (index: number) => [number, number]): void {
    for (let i = 0; i < count; i++) this.points.set(place(i), i * 2)

    mesh.writeLine(this.points, count)
    mesh.setStyle(this.options, frame, true)
    applyPixelFrame(mesh, frame)
    if (this.options.dash !== undefined) mesh.writeDistances()
  }
}
