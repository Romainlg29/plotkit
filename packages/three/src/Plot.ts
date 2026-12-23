import {
  AxisView,
  type AxisSelection,
  type AxisViewOptions,
  createCategoryScale,
  createDefaultInteractions,
  Cursor,
  type DefaultInteractionOptions,
  type Domain,
  type Interaction,
  InteractionArea,
  type InteractionAxes,
  linearScale,
} from '@plotkit/core'
import { type EventListener, type Intersection, LinearSRGBColorSpace, Matrix4, Object3D, Plane, Ray, type Raycaster, Vector3 } from 'three'
import type { Renderer } from 'three/webgpu'

import { fitViews, releaseViews } from './fitViews.js'
import { BandMark, type BandMarkOptions } from './marks/BandMark.js'
import { placeFraction } from './marks/framePosition.js'
import type { Mark, MarkHost, PlotPlace } from './marks/Mark.js'
import { createColorReader } from './plotColors.js'
import type { PlotEventMap } from './PlotEvents.js'
import type { ColorReader, PlotFrame, PlotMargin } from './PlotFrame.js'
import { growMargin, placeArea, placeCircle, type PolarProjection } from './plotLayout.js'
import { readAtlas } from './text/GlyphAtlas.js'

/** Where a plot goes on its canvas, in fractions of it from the top left. */
export interface PlotRegion {
  left?: number
  top?: number
  width?: number
  height?: number
}

/**
 * The values along an axis: from one to another (`[0, 100]`), names in a row (`['Mon', 'Tue']`), the options of a view, or a
 * view shared with other plots, which then move together.
 */
export type PlotAxis = AxisView | AxisViewOptions | Domain | readonly string[]

/** The options of a `Plot`. */
export interface PlotOptions {
  /** The values across. Default: what the marks draw. */
  x?: PlotAxis
  /** The values up, or from the centre out. Default: what the marks draw, with a little room. */
  y?: PlotAxis
  /** `'polar'` turns x around a centre, once clockwise from the top. Default: `'cartesian'`. */
  projection?: 'cartesian' | 'polar' | PolarProjection
  /** Room around the area, in pixels. Default: `'auto'`, what the axes need; an edge left out is automatic too. */
  margin?: 'auto' | number | Partial<PlotMargin>
  /** Keeps a unit of y this many times as long as a unit of x: 1 for maps and shapes. Default: the area fills the plot. */
  aspect?: number
  /** Where the plot goes on its canvas. Default: all of it. */
  region?: PlotRegion
  /** False leaves the views still, whatever interactions were added. Default: true. */
  interactive?: boolean
  /** Give one cursor to several plots and pointing at one shows on all. Default: the plot's own. */
  cursor?: Cursor
  /** The colour of axes, grids and text. Default: the CSS `color` of the canvas' container. */
  ink?: string
  /** The CSS font family of text. Default: the container's. */
  font?: string
}

/** What a plot takes from the page around it. */
export interface PlotTheme {
  /** The colour of axes, grids and text where the options give none. */
  readonly ink: string
  readonly font: string
  /** Reads the colours of marks. */
  readonly readColor: ColorReader
}

/** What the pointer is on: a mark, and which of its parts. */
export interface PlotHit {
  readonly mark: Mark
  /** The number of the sample, the cell or the part, in the order of the data. */
  readonly index: number
}

/** A point of a plot: its values, and whether it is in the area data is drawn in, or on a mark of a 3D plot. */
export interface PlotPoint {
  readonly x: number
  readonly y: number
  /** The height in a 3D plot; NaN in a flat one. */
  readonly z: number
  readonly isInside: boolean
  /** The mark there, for those whose parts can be told apart: points, slices, tiles, shapes. Lines and bars follow x instead. */
  readonly hit: PlotHit | null
}

const EDGES = ['top', 'right', 'bottom', 'left'] as const
const PREPARE_EVENT = { type: 'plotprepare' } as const
const DEFAULT_SIZE = { width: 640, height: 400 } as const

const POLAR: PolarProjection = {}
const NO_INTERACTIONS: readonly Interaction[] = []
const DEFAULT_INTERACTIONS: readonly Interaction[] = /* @__PURE__ */ createDefaultInteractions()
/** Over every mark, and under nothing. */
const SELECTION_LAYER = 1000

const isMark = (object: object): object is Mark => (object as { isPlotMark?: boolean }).isPlotMark === true

const isInteraction = (object: object): object is Interaction => (object as { isPlotInteraction?: boolean }).isPlotInteraction === true

const isNames = (axis: PlotAxis): axis is readonly string[] => Array.isArray(axis) && typeof axis[0] === 'string'

const readViewOptions = (axis: Exclude<PlotAxis, AxisView>): AxisViewOptions => {
  if (isNames(axis)) return { scale: createCategoryScale(axis) }

  return Array.isArray(axis) ? { domain: axis as unknown as Domain } : (axis as AxisViewOptions)
}

/**
 * The view an option asks for: the plot's own one so far, moved to the new domain, when it can still serve.
 * @example
 *
 * @internal
 */
export const resolveView = (axis: PlotAxis = {}, previous: AxisView | null = null): AxisView => {
  if (axis instanceof AxisView) return axis

  const options = readViewOptions(axis)
  const { domain, scale } = options

  if (previous === null || (scale === undefined ? previous.scale !== linearScale : scale !== previous.scale)) return new AxisView(options)

  if (domain === undefined) return previous.isAutomatic ? previous : new AxisView(options)

  previous.setDomain(domain)

  return previous
}

/**
 * Marks drawn over a pair of views. It is a three.js object, one unit per pixel, y up from its bottom left corner: put it on
 * a `PlotCanvas`, or in a scene of your own and call `prepare` before each render.
 *
 * @example
 * ```ts
 * import { AxisMark, GridMark, LineMark, Plot, PlotCanvas } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 3], y: [0, 10] })
 * plot.add(new GridMark(), new LineMark({ data: [2, 8, 3, 9] }), new AxisMark({ edge: 'bottom' }), new AxisMark({ edge: 'left' }))
 * const canvas = new PlotCanvas({ container: document.querySelector<HTMLElement>('#chart')! })
 * canvas.add(plot)
 * ```
 */
export class Plot extends Object3D<PlotEventMap> implements MarkHost {
  readonly isPlot = true
  protected options: PlotOptions
  protected xView: AxisView
  protected yView: AxisView
  protected readonly ownCursor = new Cursor()
  protected readonly size = { ...DEFAULT_SIZE, pixelRatio: 1 } as { width: number; height: number; pixelRatio: number }
  protected theme: PlotTheme = { ink: '#000000', font: 'system-ui, sans-serif', readColor: createColorReader() }
  protected readonly automaticMargin: PlotMargin = { top: 0, right: 0, bottom: 0, left: 0 }
  protected readonly listeners = new Set<() => void>()
  /** Marks to update before the next frame, when not all of them. */
  protected readonly staleMarks = new Set<Mark>()
  protected isStale = true
  protected linearOutput = false
  protected frame: PlotFrame
  protected stopViews: (() => void)[] = []
  protected readonly added: Interaction[] = []
  /** Who listens to each pointer event. */
  protected readonly eventListeners = new Map<string, Set<unknown>>()
  /** What is being selected by dragging, over the data. */
  protected readonly selection = new BandMark({ layer: SELECTION_LAYER, opacity: 0.18 })
  /** Moving an automatic axis while it is fitted must not ask for another frame. */
  protected isFitting = false

  constructor(options: PlotOptions = {}) {
    super()
    this.options = options
    this.xView = resolveView(options.x)
    this.yView = resolveView(options.y)
    this.frame = this.createFrame()
    this.watchViews()
  }

  get x(): AxisView {
    return this.xView
  }

  get y(): AxisView {
    return this.yView
  }

  /** What the reader points at. A `CrosshairMark` or a readout follows it. */
  get cursor(): Cursor {
    return this.options.cursor ?? this.ownCursor
  }

  /** What the reader can do: the interactions added, or the default ones when there are none. */
  get interactions(): readonly Interaction[] {
    if (this.options.interactive === false) return NO_INTERACTIONS

    return this.added.length === 0 ? this.defaultInteractions : this.added
  }

  /** Whether something listens for a press, and may drag. */
  get hasPressListener(): boolean {
    return this.listensTo('plotpointerdown')
  }

  /** Whether its marks hide each other by how far they are, which takes a canvas with a depth buffer. */
  get needsDepth(): boolean {
    return false
  }

  get region(): PlotRegion {
    return this.options.region ?? {}
  }

  /** How the plot was laid out at the last `prepare`: its size and the area data is drawn in, in pixels. */
  get layout(): PlotFrame {
    return this.frame
  }

  /** Whether something changed since the last `prepare`. */
  get needsPrepare(): boolean {
    return this.isStale || this.staleMarks.size > 0
  }

  /** Changes some options and keeps the others. A new domain keeps the plot's own view, and with it the reader's zoom. */
  setOptions(options: Partial<PlotOptions>): void {
    const { cursor, options: previous } = this

    this.options = { ...previous, ...options }
    const x = 'x' in options ? resolveView(options.x, previous.x instanceof AxisView ? null : this.xView) : this.xView
    const y = 'y' in options ? resolveView(options.y, previous.y instanceof AxisView ? null : this.yView) : this.yView

    if (x !== this.xView || y !== this.yView) {
      releaseViews(this)
      this.xView = x
      this.yView = y
      this.watchViews()
    }

    // Marks that follow the plot's cursor follow the new one
    if (this.cursor !== cursor) for (const mark of this.listMarks()) mark.connect(this)

    this.resetMargin()
    this.invalidate()
  }

  /** The plot's size in pixels, which are its units. A `PlotCanvas` sets it. */
  setSize(width: number, height: number, pixelRatio = this.size.pixelRatio): void {
    const { size } = this

    if (size.width === width && size.height === height && size.pixelRatio === pixelRatio) return

    size.width = width
    size.height = height
    size.pixelRatio = pixelRatio
    this.resetMargin()
    this.watchViews()
    this.invalidate()
  }

  /** What the page around the plot looks like. A `PlotCanvas` passes on its container's style. */
  setTheme(theme: PlotTheme): void {
    this.theme = theme
    this.resetMargin()
    this.invalidate()
  }

  /** Calls `listener` whenever the plot should be drawn again. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  invalidate(mark?: Mark): void {
    if (mark === undefined) this.isStale = true
    else this.staleMarks.add(mark)

    for (const listener of this.listeners) listener()
  }

  /** Brings the marks up to date. Call it before rendering a scene of your own; a `PlotCanvas` does it for its plots. */
  prepare(renderer?: Pick<Renderer, 'outputColorSpace'>): void {
    const linearOutput = renderer !== undefined && renderer.outputColorSpace !== LinearSRGBColorSpace

    if (linearOutput !== this.linearOutput) {
      this.linearOutput = linearOutput
      this.isStale = true
    }

    if (!this.needsPrepare) return

    this.fit()
    const isStale = this.isStale
    const staleMarks = [...this.staleMarks]

    // Before the updates: one that fills the glyph atlas asks for another
    this.isStale = false
    this.staleMarks.clear()
    if (isStale) {
      this.layOut()
      for (const [index, mark] of this.listMarks().entries()) {
        this.applyOrder(mark, index)
        mark.update(this.frame)
      }
    } else for (const mark of staleMarks) mark.update(this.frame)

    this.dispatchEvent(PREPARE_EVENT)
  }

  /** Where values lie, in pixels from the plot's top left. A 3D plot also takes a height. */
  toPixels(x: number, y: number, _z?: number): readonly [x: number, y: number] {
    return placeFraction(this.frame, this.xView.toFraction(x), this.yView.toFraction(y))
  }

  /** The same for values the reader can see: null outside what the views show. */
  toVisiblePixels(x: number, y: number, z?: number): readonly [x: number, y: number] | null {
    return [this.xView.toFraction(x), this.yView.toFraction(y)].every(fraction => fraction >= 0 && fraction <= 1) ? this.toPixels(x, y, z) : null
  }

  /** The values at a point, in pixels from the plot's top left, and the mark there. */
  fromPixels(xPixels: number, yPixels: number): PlotPoint {
    const point = this.readPoint(xPixels, yPixels)

    return { ...point, hit: point.isInside ? this.findHit({ x: point.x, y: point.y, xPixels, yPixels }) : null }
  }

  /** What the reader points at: the mark and the number of its part. It changes with the cursor: subscribe to that. */
  get hit(): PlotHit | null {
    const { active, source, x, y } = this.cursor

    if (!active || source !== this) return null

    const [xPixels, yPixels] = this.toPixels(x, y)

    return this.findHit({ x, y, xPixels, yPixels })
  }

  /** The mark painted last of those at a point. */
  protected findHit(place: PlotPlace): PlotHit | null {
    const marks = this.listMarks().toSorted((first, second) => first.layer - second.layer)

    for (const mark of marks.toReversed()) {
      const index = mark.visible ? mark.findPart(place) : null

      if (index !== null) return { mark, index }
    }

    return null
  }

  protected readPoint(xPixels: number, yPixels: number): Omit<PlotPoint, 'hit'> {
    const { left, right, top, bottom, polar } = this.frame
    let across = (xPixels - left) / (right - left)
    let up = (bottom - yPixels) / (bottom - top)

    if (polar !== null) {
      const turn = Math.PI * 2 * Math.sign(polar.sweepRadians)
      const angle = Math.atan2(yPixels - polar.centerY, xPixels - polar.centerX) - polar.startRadians
      const distance = Math.sqrt((xPixels - polar.centerX) ** 2 + (yPixels - polar.centerY) ** 2)

      // From 0 to a full turn, in the direction of the sweep
      across = (((angle % turn) + turn) % turn) / polar.sweepRadians
      up = (distance - polar.innerRadius) / (polar.outerRadius - polar.innerRadius)
    }

    return {
      x: this.xView.fromFraction(across),
      y: this.yView.fromFraction(up),
      z: Number.NaN,
      isInside: across >= 0 && across <= 1 && up >= 0 && up <= 1,
    }
  }

  /** Points the cursor at what is under the pointer. A `PlotCanvas` calls it. @internal */
  pointAt(xPixels: number, yPixels: number, _isPressed: boolean): void {
    const point = this.readPoint(xPixels, yPixels)

    if (point.isInside) this.cursor.moveTo(point.x, point.y, this, point.z)
    else this.cursor.leave()
  }

  /** What interactions move, for a plot that stands at a point of its canvas. @internal */
  createInteractionArea(left: number, top: number): InteractionArea {
    const { frame, showSelection } = this
    const edges = { left: left + frame.left, top: top + frame.top, right: left + frame.right, bottom: top + frame.bottom }

    return new InteractionArea({ x: this.xView, y: this.yView, ...edges, polar: frame.polar !== null, showSelection })
  }

  /** The interactions of a plot that is given none, to add next to others. */
  createInteractions(options: DefaultInteractionOptions = {}): Interaction[] {
    return createDefaultInteractions(options)
  }

  /** Whether something listens to an event of the pointer. @internal */
  listensTo(type: string): boolean {
    return (this.eventListeners.get(type)?.size ?? 0) > 0
  }

  /** Zooms by a factor around the middle, for a button: 2 shows half as much. */
  zoomBy(factor: number, axes: InteractionAxes = 'both'): void {
    if (axes !== 'y') this.xView.zoomBy(factor)

    if (axes !== 'x') this.yView.zoomBy(factor)
  }

  /** Shows everything again. */
  resetView(axes: InteractionAxes = 'both'): void {
    if (axes !== 'y') this.xView.reset()

    if (axes !== 'x') this.yView.reset()
  }

  /** Shows a range over the data, as an interaction does while one is dragged; null takes it away. */
  showSelection = (selection: AxisSelection | null, fill?: string): void => {
    const { selection: band } = this

    if (selection === null) super.remove(band)
    else {
      band.setOptions({ x: selection.x ?? undefined, y: selection.y ?? undefined, fill } as Partial<BandMarkOptions>)
      if (band.parent !== this) super.add(band)
    }

    this.invalidate()
  }

  /** Adds marks, which paint in this order, and interactions, which then replace the default ones. */
  override add(...objects: (Object3D | Interaction)[]): this {
    for (const object of objects) {
      if (isInteraction(object)) {
        this.added.push(object)
        continue
      }

      super.add(object)
      if (isMark(object)) object.connect(this)
    }

    this.resetMargin()
    this.invalidate()

    return this
  }

  override remove(...objects: (Object3D | Interaction)[]): this {
    for (const object of objects) {
      if (isInteraction(object)) {
        if (this.added.includes(object)) this.added.splice(this.added.indexOf(object), 1)

        continue
      }

      if (isMark(object) && object.parent === this) {
        object.disconnect()
        this.staleMarks.delete(object)
      }

      super.remove(object)
    }

    this.resetMargin()
    this.invalidate()

    return this
  }

  override addEventListener<Type extends keyof PlotEventMap>(type: Type, listener: EventListener<PlotEventMap[Type], Type, this>): void {
    super.addEventListener(type, listener)
    this.eventListeners.set(type, (this.eventListeners.get(type) ?? new Set()).add(listener))
  }

  override removeEventListener<Type extends keyof PlotEventMap>(type: Type, listener: EventListener<PlotEventMap[Type], Type, this>): void {
    super.removeEventListener(type, listener)
    this.eventListeners.get(type)?.delete(listener)
  }

  /** Hits the plot's rectangle, so that a scene can point at it: `intersection.uv` times its size is a place on it. */
  override raycast(raycaster: Raycaster, intersects: Intersection[]): void {
    const { width, height } = this.size
    const ray = new Ray().copy(raycaster.ray).applyMatrix4(new Matrix4().copy(this.matrixWorld).invert())
    const point = ray.intersectPlane(new Plane(new Vector3(0, 0, 1), 0), new Vector3())

    if (point === null || point.x < 0 || point.x > width || point.y < 0 || point.y > height) return

    point.applyMatrix4(this.matrixWorld)
    const distance = raycaster.ray.origin.distanceTo(point)

    if (distance >= raycaster.near && distance <= raycaster.far) intersects.push({ distance, point, object: this })
  }

  /** Lets go of shared views, and disposes every mark. */
  override dispose(): void {
    for (const stop of this.stopViews) stop()

    this.stopViews = []
    releaseViews(this)
    this.selection.dispose()
    for (const mark of this.listMarks()) {
      this.remove(mark)
      mark.dispose()
    }

    this.listeners.clear()
  }

  protected get defaultInteractions(): readonly Interaction[] {
    return DEFAULT_INTERACTIONS
  }

  protected listMarks(): Mark[] {
    return (this.children as Object3D[]).filter(child => isMark(child))
  }

  protected readonly invalidateAll = (): void => {
    if (this.isFitting) this.isStale = true
    else this.invalidate()
  }

  protected fit(): void {
    this.isFitting = true
    fitViews(this, this.listMarks())
    this.isFitting = false
  }

  /** Also follows the glyph atlas: text is laid out again when a web font arrives. */
  protected watchViews(): void {
    for (const stop of this.stopViews) stop()

    this.stopViews = this.listSources().map(source => source.subscribe(this.invalidateAll))
  }

  protected listSources(): { subscribe(listener: () => void): () => void }[] {
    return [this.xView, this.yView, readAtlas(this.size.pixelRatio)]
  }

  /** Lets an automatic margin shrink again: between these moments it only grows, so that panning never shakes the plot. */
  protected resetMargin(): void {
    for (const edge of EDGES) this.automaticMargin[edge] = 0
  }

  protected layOut(): void {
    const marks = this.listMarks()

    // Ticks depend on the area and the area on their labels: a second pass settles it
    for (let pass = 0; pass < 2; pass++) {
      const measured: PlotMargin = { top: 0, right: 0, bottom: 0, left: 0 }

      this.frame = this.createFrame()
      for (const mark of marks) mark.measure(this.frame, measured)

      if (!growMargin(this.automaticMargin, measured)) return
    }

    this.frame = this.createFrame()
  }

  protected createFrame(): PlotFrame {
    const { options, size, theme, xView: x, yView: y, linearOutput } = this
    const { projection = 'cartesian', aspect, ink = theme.ink, font = theme.font } = options
    const area = placeArea(size, this.readMargin(), { x, y, aspect })

    return {
      ...size,
      ...area,
      x,
      y,
      polar: projection === 'cartesian' ? null : placeCircle(area, projection === 'polar' ? POLAR : projection),
      ink,
      font,
      readColor: theme.readColor,
      linearOutput,
    }
  }

  protected readMargin(): Readonly<PlotMargin> {
    const { margin = 'auto' } = this.options

    if (margin === 'auto') return this.automaticMargin

    if (typeof margin === 'number') return { top: margin, right: margin, bottom: margin, left: margin }

    return { ...this.automaticMargin, ...margin }
  }

  /** Marks paint by layer, then in the order they were added. */
  protected applyOrder(mark: Mark, index: number): void {
    const order = this.renderOrder + mark.layer + index / 1024

    if (mark.renderOrder === order) return

    mark.traverse(object => {
      object.renderOrder = order
    })
  }
}
