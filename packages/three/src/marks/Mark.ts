import { AxisView, type Cursor, type Domain, type Interaction, type Scale } from '@plotkit/core'
import { Object3D } from 'three'

import type { PlotFrame, PlotMargin } from '../PlotFrame.js'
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
  x?: AxisView
  /** Default: the plot's y view. */
  y?: AxisView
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
    const { x, y } = this.options as { x?: unknown; y?: unknown }

    return { x: x instanceof AxisView ? x : undefined, y: y instanceof AxisView ? y : undefined }
  }

  /** What this mark follows: it is drawn again when any of them changes. */
  protected listSources(): readonly (Subscribable | undefined)[] {
    return []
  }

  /** Changes some options and keeps the others. An option set to undefined goes back to its default. */
  setOptions(options: Partial<Options>): void {
    this.options = { ...this.options, ...options }
    if ('name' in options) this.name = options.name ?? ''

    this.optionsChanged()
    if (this.host !== null) this.watchSources()

    this.host?.invalidate()
  }

  /** Called by the plot the mark is added to. @internal */
  connect(host: MarkHost): void {
    this.host = host
    this.watchSources()
  }

  /** Called by the plot the mark is removed from. @internal */
  disconnect(): void {
    this.host = null
    for (const stop of this.watched.values()) stop()

    this.watched.clear()
  }

  /** Frees what the mark holds on the GPU. Remove it from its plot first. */
  override dispose(): void {
    this.disconnect()
  }

  /** Runs after `setOptions`, before the next `update`: drop what was made from the old options. */
  protected optionsChanged(): void {}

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
