import { type AxisView, type Cursor, type Domain, type Interaction, type NumberList, readTransition, type Scale, Transition } from '@plotkit/core'
import { Object3D } from 'three'

import type { PlotFrame, PlotMargin } from '../PlotFrame.js'
import { OptionMotion, type MovingMarkOptions, type MovingNames } from '../transitions/OptionMotion.js'
import type { MarkColorScale, MarkSwatch } from './markColors.js'
import { findPartsInside, type MarkPlacement } from './findInside.js'
import type { PixelOutline } from './PixelOutline.js'
import { fadeMeshes } from './fadeMeshes.js'
import type { ReadableParts } from './readableParts.js'

const NO_INTERACTIONS: readonly Interaction[] = []

/** Something a mark reads and follows: a series, a grid, a view, a cursor. */
export interface Subscribable {
  subscribe(listener: () => void): () => void
}

/** What a mark knows of the plot it is in. */
export interface MarkHost {
  /** What the reader points at. */
  readonly cursor: Cursor
  /** Asks for the plot to be drawn again, with this mark updated, or every one of them when none is given. */
  invalidate(mark?: Mark): void
}

/** A point of a flat plot, in the values of its views and in pixels from its top left. */
export interface PlotPlace {
  readonly x: number
  readonly y: number
  readonly xPixels: number
  readonly yPixels: number
}

/** The part of a mark that is nearest to a point. */
export interface NearPart {
  /** The number of the sample, in the order of the data. */
  readonly index: number
  /** In pixels. */
  readonly distance: number
}

/** What a mark draws, for axes without a domain of their own. Null, or left out, for an axis it says nothing about. */
export interface MarkExtent {
  readonly x?: Domain | null
  readonly y?: Domain | null
  /** The height, in a 3D plot. */
  readonly z?: Domain | null
  /** Room to leave past the ends, as a fraction of the range; none past a 0. Default: 0 for x, 0.05 for y and z. */
  readonly xPadding?: number
  readonly yPadding?: number
  readonly zPadding?: number
}

/** The scales of the axes a mark is fitted to. */
export interface MarkScales {
  readonly x: Scale
  readonly y: Scale
}

/** Options every mark takes. */
export interface MarkOptions {
  /** Higher layers paint over lower ones; marks of one layer paint in the order they were added. Default: 0. */
  layer?: number
  /** What it shows, for a `Legend`, which lists the marks that have one, and for screen readers. Default: nothing. */
  name?: string
}

/** Options of marks placed by the plot's views, which can follow others: a second y axis is a view of its own. */
export interface ViewedMarkOptions extends MarkOptions {
  /** Default: the plot's x view. */
  xView?: AxisView
  /** Default: the plot's y view. */
  yView?: AxisView
}

/**
 * Anything a plot draws. Extend it for a mark of your own: build meshes in the constructor, and place them in `update`,
 * which runs before a frame in which the view, the size or the options changed. `@plotkit/three/nodes` has the parts.
 *
 * @example
 * ```ts
 * import { Mark, type MarkOptions, type PlotFrame } from '@plotkit/three'
 * class Watermark extends Mark<MarkOptions & { text: string }> {
 *   override update(frame: PlotFrame): void {
 *     console.log(this.options.text, frame.width)
 *   }
 * }
 * const mark = new Watermark({ text: 'Draft', layer: 10 })
 * ```
 */
export abstract class Mark<Options extends MarkOptions = MarkOptions> extends Object3D {
  readonly isPlotMark = true
  protected options: Options
  protected host: MarkHost | null = null
  protected fading = 0
  protected isFaded = false
  protected readonly watched = new Map<Subscribable, () => void>()
  /** What its options move through, on the way to those it was given last. */
  protected motion: OptionMotion<Options> | null = null
  protected readonly transition = new Transition(progress => this.advanceMotion(progress))
  protected hasAppeared = false
  protected fittedScales: MarkScales | undefined

  constructor(options: Options) {
    super()
    this.options = options
    this.name = options.name ?? ''
    // Marks stand where their plot does: nothing to compute per frame
    this.matrixAutoUpdate = false
  }

  /** Higher layers paint over lower ones. */
  get layer(): number {
    return this.options.layer ?? 0
  }

  /** Places what the mark draws for this frame. */
  abstract update(frame: PlotFrame): void

  /** Raises the plot's automatic margin to what the mark needs outside its area. Only axes do. */
  measure(_frame: PlotFrame, _margin: PlotMargin): void {}

  /** Adds to the margin what the mark needs beyond the axes, whose room is in it already. A `ColorBarMark` stands there. */
  measureOutside(_frame: PlotFrame, _margin: PlotMargin): void {}

  /** How a legend shows it. Default: a box in its `fill`, or its `stroke`. */
  get swatch(): MarkSwatch {
    const { fill, stroke } = this.options as { fill?: string; stroke?: string }

    return { shape: 'box', color: fill ?? stroke }
  }

  /** What its colours stand for, where they are those of a ramp: a `ColorBarMark` shows it. Default: null. */
  get colorScale(): MarkColorScale | null {
    return null
  }

  /** Fades it, to let others stand out: from 0, as it is, to 1, out of sight. */
  fadeTo(amount: number): void {
    if (amount === this.fading) return

    this.fading = amount
    this.invalidate()
  }

  /** Called by the plot after `update`, which forgets how faded its meshes were. @internal */
  applyFade(): void {
    if (this.fading === 0 && !this.isFaded) return

    this.isFaded = this.fading > 0
    fadeMeshes(this, this.fading)
  }

  /** What it draws, for axes without a domain of their own. Null for a mark that only follows them, as an axis or a grid. */
  readExtent(_scales?: MarkScales): MarkExtent | null {
    return null
  }

  /** What of it is at a point of a flat plot, as a number in the order of its data: the plot's `hit`. Default: nothing. */
  findPart(_place: PlotPlace): number | null {
    return null
  }

  /** What of it can be read value by value, with keys or by a screen reader. Default: nothing. */
  readParts(): ReadableParts | null {
    return null
  }

  /** The part nearest to a point of a flat plot, within `reach` pixels: for a line, which is too thin to be right under the pointer. */
  findNear(_place: PlotPlace, _reach: number, _frame: PlotFrame): NearPart | null {
    return null
  }

  /** Which of its parts are inside an outline drawn over the plot. Default: those of `readParts`, at their places. */
  findInside(outline: PixelOutline, frame: PlotFrame): readonly number[] {
    const parts = this.readParts()

    return parts === null ? [] : findPartsInside(parts, outline, this.placeIn(frame))
  }

  /** The frame with the views the mark is placed by. */
  protected placeIn(frame: PlotFrame): MarkPlacement {
    const { x = frame.x, y = frame.y } = this.views

    return { frame, x, y }
  }

  /** What the reader can do with it: the plot takes these interactions, and gives them back, with the mark. */
  get interactions(): readonly Interaction[] {
    return NO_INTERACTIONS
  }

  /** The views it is placed by, where they are not the plot's. */
  get views(): { readonly x: AxisView | undefined; readonly y: AxisView | undefined } {
    const { xView, yView } = this.options as ViewedMarkOptions

    return { x: xView, y: yView }
  }

  /** What this mark follows: it is drawn again when any of them changes. */
  protected listSources(): readonly (Subscribable | undefined)[] {
    return []
  }

  /** Changes some options and keeps the others. An option set to undefined goes back to its default. */
  setOptions(options: Partial<Options>): void {
    const next = { ...this.wantedOptions, ...options }

    if ('name' in options) this.name = options.name ?? ''

    if (this.host === null || !this.moveTo(next, this.options)) {
      this.endMotion()
      this.applyOptions(next)
    }
  }

  /** Called by the plot the mark is added to. @internal */
  connect(host: MarkHost): void {
    this.host = host
    this.watchSources()
    if (this.hasAppeared) return

    this.hasAppeared = true
    if (readTransition((this.options as MovingMarkOptions).transition)?.appear === true) this.moveTo(this.options, this.dropEntering(this.options))
  }

  /** The options it was given, which it may still be on its way to: for texts, which would flicker through what lies between. */
  protected get wantedOptions(): Options {
    return this.motion?.wanted ?? this.options
  }

  /** Which options move to new values with the `transition` option, and what each holds. Default: none. */
  protected get movingOptions(): MovingNames<Options> {
    return {}
  }

  /** What the values of an option grow from where there were none; null for those that are there at once. Default: null. */
  protected readEntry(_name: keyof Options): number | NumberList | null {
    return null
  }

  /** What it works out from its data, as options, so that it moves evenly too. Default: nothing. */
  protected pinOptions(_options: Options): Partial<Options> {
    return {}
  }

  /** What the plot fits its axes to: on the way to other data, between what both draw. @internal */
  readFittedExtent(scales?: MarkScales): MarkExtent | null {
    this.fittedScales = scales

    return this.motion === null ? this.readExtent(scales) : this.motion.mixExtents()
  }

  /** Called by the plot the mark is removed from. @internal */
  disconnect(): void {
    this.host = null
    if (this.motion !== null) this.finishMotion(this.motion)

    for (const stop of this.watched.values()) stop()

    this.watched.clear()
  }

  /** Frees what the mark holds on the GPU. Remove it from its plot first. */
  override dispose(): void {
    this.disconnect()
  }

  /** Runs after `setOptions`, before the next `update`: drop what was made from the old options. */
  protected optionsChanged(): void {}

  /** Sets off for other options. Returns false when they are to be taken at once: no transition was asked for, or nothing moves. */
  protected moveTo(to: Options, from: Partial<Options>): boolean {
    const transition = readTransition((to as MovingMarkOptions).transition)

    if (transition === null) return false

    const { movingOptions: names, motion: current } = this
    const request = { from, to, pins: this.pinOptions(to), names, readEntry: (name: keyof Options) => this.readEntry(name) }

    if (current?.accept(request) === true) {
      this.applyOptions(current.readOptions())

      return true
    }

    const motion = OptionMotion.create(request)

    if (motion === null) return false

    const before = from === this.options ? this.readFittedExtent(this.fittedScales) : null

    this.endMotion()
    this.takeOptions(to)
    motion.extents = { from: before, to: this.readExtent(this.fittedScales) }
    this.motion = motion
    this.applyOptions(motion.readOptions(0))
    this.transition.run(transition)

    return true
  }

  protected advanceMotion(progress: number): void {
    const { motion } = this

    if (motion === null) return

    if (progress === 1) this.finishMotion(motion)
    else this.applyOptions(motion.readOptions(progress))
  }

  protected finishMotion(motion: OptionMotion<Options>): void {
    this.endMotion()
    this.applyOptions(motion.wanted)
  }

  protected endMotion(): void {
    this.transition.stop()
    this.motion = null
  }

  protected takeOptions(options: Options): void {
    this.options = options
    this.optionsChanged()
  }

  protected applyOptions(options: Options): void {
    this.takeOptions(options)
    if (this.host === null) return

    this.watchSources()
    this.host.invalidate()
  }

  /** The options without those that grow from nothing. */
  protected dropEntering(options: Options): Partial<Options> {
    const entering = Object.keys(this.movingOptions).filter(name => this.readEntry(name as keyof Options) !== null)

    return { ...options, ...this.pinOptions(options), ...(Object.fromEntries(entering.map(name => [name, undefined])) as Partial<Options>) }
  }

  /** Asks for this mark to be updated and the plot drawn again. */
  protected invalidate = (): void => {
    this.host?.invalidate(this)
  }

  protected watchSources(): void {
    const sources = new Set(this.listSources())

    for (const [source, stop] of this.watched) {
      if (sources.has(source)) continue

      stop()
      this.watched.delete(source)
    }

    for (const source of sources) {
      if (source !== undefined && !this.watched.has(source)) this.watched.set(source, source.subscribe(this.invalidate))
    }
  }
}
