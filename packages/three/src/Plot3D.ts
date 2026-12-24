import {
  type AxisView,
  createOrbitInteractions,
  type DefaultInteractionOptions,
  type Direction,
  type Interaction,
  InteractionArea,
  OrbitView,
  type OrbitViewOptions,
  type ValueReader,
} from '@plotkit/core'

import { isMark3D, type Mark3D, type MarkHit } from './marks3d/Mark3D.js'
import { Plot, type PlotOptions } from './Plot.js'
import { PlotPicker } from './PlotPicker.js'
import type { PlotHit, PlotPoint } from './PlotPoint.js'
import type { PlotFrame3D } from './PlotFrame.js'
import type { PlotPart } from './plotParts.js'
import { type PlotAxis, resolveView } from './plotViews.js'
import { SpaceProjection } from './SpaceProjection.js'

/** The options of a `Plot3D`. */
export interface Plot3DOptions extends Omit<PlotOptions, 'projection' | 'aspect'> {
  /** The heights. Default: what the marks draw, with a little room. */
  z?: PlotAxis
  /** Where it is seen from: angles to start at, or an `OrbitView` shared with other plots, which then turn together. */
  orbit?: OrbitView | OrbitViewOptions
  /** How long the box is along x, y and z, next to each other. Default: `[1, 1, 0.6]`. */
  proportions?: Direction
  /** How much larger near things look, from 0 for not at all to 0.9. Default: 0.25. */
  perspective?: number
}

const DEFAULT_PROPORTIONS: Direction = [1, 1, 0.6]
const DEFAULT_INTERACTIONS: readonly Interaction[] = /* @__PURE__ */ createOrbitInteractions()
const NOWHERE: PlotPoint = { x: Number.NaN, y: Number.NaN, z: Number.NaN, isInside: false, hit: null }

/**
 * Marks in space: x and y along the floor, z up. Put it on a `PlotCanvas`, beside flat plots if you like. Dragging turns it, the
 * right button moves it, the wheel zooms. It takes the marks whose name ends in `3D`, `SurfaceMark` and `ColorBarMark`.
 *
 * @example
 * ```ts
 * import { Axes3DMark, Plot3D, PlotCanvas, Scatter3DMark } from '@plotkit/three'
 * const plot = new Plot3D({ z: [0, 10], orbit: { azimuthDegrees: 45 } })
 * plot.add(new Axes3DMark({ x: 'Width', y: 'Depth', z: 'Height' }), new Scatter3DMark({ data: [[0, 0, 2], [1, 3, 8]] }))
 * const canvas = new PlotCanvas({ container: document.querySelector<HTMLElement>('#chart')! })
 * canvas.add(plot)
 * ```
 */
export class Plot3D extends Plot {
  readonly isPlot3D = true
  declare protected options: Plot3DOptions
  // Made when first asked for, which the constructor of `Plot` does
  declare protected zView: AxisView | undefined
  declare protected orbitView: OrbitView | undefined
  protected lastPoint: { xPixels: number; yPixels: number; point: PlotPoint } | null = null

  protected pointed: PlotHit | null = null

  constructor(options: Plot3DOptions = {}) {
    super(options)
  }

  /** The heights on screen. */
  get z(): AxisView {
    return (this.zView ??= resolveView(this.options.z))
  }

  /** What the reader points at: the mark and the number of its sample. It changes with the cursor: subscribe to that. */
  override get hit(): PlotHit | null {
    return this.cursor.active && this.cursor.source === this ? this.pointed : null
  }

  /** Where the plot is seen from. */
  get orbit(): OrbitView {
    const { orbit } = this.options

    return (this.orbitView ??= orbit instanceof OrbitView ? orbit : new OrbitView(orbit))
  }

  override get layout(): PlotFrame3D {
    return this.frame as PlotFrame3D
  }

  override get needsDepth(): boolean {
    return true
  }

  override setOptions(options: Partial<Plot3DOptions>): void {
    const { zView, options: previous } = this

    this.options = { ...previous, ...options }
    if ('z' in options) this.zView = resolveView(options.z, zView === undefined || previous.z === zView ? null : zView)

    if ('orbit' in options) this.orbitView = undefined

    this.watchViews()
    super.setOptions(options)
  }

  override prepare(renderer?: Parameters<Plot['prepare']>[0]): void {
    if (this.needsPrepare) this.lastPoint = null

    super.prepare(renderer)
  }

  /** Where values lie, in pixels from the plot's top left. Default height: the floor. */
  override toPixels(x: number, y: number, z = this.z.start): readonly [x: number, y: number] {
    const [xPixels, yPixels] = this.layout.space.project(this.x.toFraction(x), this.y.toFraction(y), this.z.toFraction(z))

    return [xPixels, yPixels]
  }

  override toVisiblePixels(x: number, y: number, z = this.z.start): readonly [x: number, y: number] | null {
    const isShown = [this.x.toFraction(x), this.y.toFraction(y), this.z.toFraction(z)].every(fraction => fraction >= 0 && fraction <= 1)

    return isShown ? this.toPixels(x, y, z) : null
  }

  /** The values of the nearest thing drawn at a point, in pixels from the plot's top left. */
  override fromPixels(xPixels: number, yPixels: number): PlotPoint {
    const { lastPoint } = this

    if (lastPoint?.xPixels === xPixels && lastPoint.yPixels === yPixels) return lastPoint.point

    const point = this.findPoint(xPixels, yPixels)

    this.lastPoint = { xPixels, yPixels, point }

    return point
  }

  protected override readPoint(xPixels: number, yPixels: number): PlotPoint {
    return this.fromPixels(xPixels, yPixels)
  }

  /** Looks under the pointer only for those who follow the cursor, and not while the plot is being turned. @internal */
  override pointAt(xPixels: number, yPixels: number, isPressed: boolean): void {
    if (isPressed || !this.cursor.isFollowed) {
      this.cursor.leave()

      return
    }

    this.pointed = this.fromPixels(xPixels, yPixels).hit
    super.pointAt(xPixels, yPixels, isPressed)
  }

  /** @internal */
  override pointAtPart(hit: PlotHit, { x, y, z = Number.NaN }: { readonly x: number; readonly y: number; readonly z?: number }): void {
    this.pointed = hit
    this.cursor.moveTo(x, y, this, z)
  }

  /** @internal */
  override createInteractionArea(left: number, top: number, reader: ValueReader | null = null): InteractionArea {
    const { frame, orbit, showSelection } = this
    const edges = { left: left + frame.left, top: top + frame.top, right: left + frame.right, bottom: top + frame.bottom }

    return new InteractionArea({ x: this.x, y: this.y, ...edges, orbit, showSelection, reader, picker: new PlotPicker(this, left, top) })
  }

  override createInteractions({ wheelKeys }: DefaultInteractionOptions = {}): Interaction[] {
    return createOrbitInteractions(wheelKeys === undefined ? {} : { wheelKeys })
  }

  override resetView(axes: Parameters<Plot['resetView']>[0] = 'both'): void {
    super.resetView(axes)
    if (axes !== 'both') return

    this.z.reset()
    this.orbit.reset()
  }

  /** Zooms by a factor, for a button: the whole plot, or the values along one axis. */
  override zoomBy(factor: number, axes: Parameters<Plot['zoomBy']>[1] = 'both'): void {
    if (axes === 'both') this.orbit.zoomBy(factor, 0, 0, this.orbit.transition)
    else super.zoomBy(factor, axes)
  }

  /** Adds marks made for space, and interactions, which then replace the default ones. */
  override add(...objects: PlotPart[]): this {
    for (const object of objects) {
      if ((object as { isPlotMark?: boolean }).isPlotMark === true && !isMark3D(object)) {
        throw new Error('Plot3D: this mark draws on a flat plot. Use one made for space, such as Line3DMark for LineMark, or put it in a Plot.')
      }
    }

    return super.add(...objects)
  }

  protected override get defaultInteractions(): readonly Interaction[] {
    return DEFAULT_INTERACTIONS
  }

  protected override listSources(): { subscribe(listener: () => void): () => void }[] {
    return [...super.listSources(), this.z, this.orbit]
  }

  protected override createFrame(): PlotFrame3D {
    const { proportions = DEFAULT_PROPORTIONS, perspective = 0.25 } = this.options
    const frame = super.createFrame()

    if (!(perspective >= 0) || perspective > 0.9) throw new Error(`Plot3D: perspective goes from 0 to 0.9, not ${perspective}.`)

    return { ...frame, z: this.z, space: new SpaceProjection({ area: frame, orbit: this.orbit, proportions, perspective }) }
  }

  protected findPoint(xPixels: number, yPixels: number): PlotPoint {
    let nearest: { mark: Mark3D; hit: MarkHit } | null = null

    for (const mark of this.listMarks() as Mark3D[]) {
      const hit = mark.visible ? mark.findHit(xPixels, yPixels, this.layout) : null

      if (hit !== null && (nearest === null || hit.depth > nearest.hit.depth)) nearest = { mark, hit }
    }

    if (nearest === null) return NOWHERE

    const { mark, hit } = nearest

    return { x: hit.x, y: hit.y, z: hit.z, isInside: true, hit: { mark, index: hit.index } }
  }
}
