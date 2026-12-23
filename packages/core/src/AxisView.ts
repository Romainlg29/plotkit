import { linearScale, type Domain, type Scale } from './scale.js'
import { describeNumber } from './ticks.js'

/**
 * The options of an `AxisView`.
 *
 * @example
 * ```ts
 * import { AxisView, logarithmicScale } from '@plotkit/core'
 * const view = new AxisView({ domain: [1, 1e6], scale: logarithmicScale, maximumZoom: 1000 })
 * ```
 */
export interface AxisViewOptions {
  /** The whole of the data: what the view shows first and returns to with `reset()`. Default: what the marks that use it draw. */
  domain?: Domain
  /** Default: `linearScale`. */
  scale?: Scale
  /** Keeps the view inside the domain, so it cannot be panned past the data. Default: true. */
  clamp?: boolean
  /** How far out the view zooms: 1 shows the whole domain at most, 0.5 twice as much. Default: 1 when clamped, otherwise 0.001. */
  minimumZoom?: number
  /** How far in the view zooms, as a factor of the domain. Default: 1,000,000. */
  maximumZoom?: number
}

/** A function called after every change of a view. */
export type AxisViewListener = () => void

/**
 * The part of an axis on screen. Plots, marks and axes read it, interactions move it. Give the same view to several plots and
 * they pan and zoom together, on one canvas or many: there is nothing else to synchronize.
 *
 * @example
 * ```ts
 * import { AxisView } from '@plotkit/core'
 * const time = new AxisView({ domain: [0, 3600] })
 * const stop = time.subscribe(() => console.log(time.start, time.end))
 * time.setRange(600, 1200)
 * time.reset()
 * stop()
 * ```
 */
export class AxisView {
  readonly scale: Scale
  /** Where the view starts and ends on the scale's straight line (`scale.forward`), which is what the GPU transform uses. */
  startPosition = 0
  endPosition = 1
  /** Grows with every change: compare it to know whether anything moved. */
  version = 0
  protected base: Domain
  protected baseStart = 0
  protected baseEnd = 1
  protected readonly clamp: boolean
  protected readonly minimumZoom: number
  protected readonly maximumZoom: number
  protected readonly listeners = new Set<AxisViewListener>()
  /** What each plot draws in a view without a domain of its own. Null once it has one. */
  protected drawn: Map<object, Domain> | null

  constructor({ domain, scale = linearScale, clamp = true, minimumZoom = clamp ? 1 : 0.001, maximumZoom = 1e6 }: AxisViewOptions = {}) {
    if (!(minimumZoom > 0) || !(maximumZoom >= minimumZoom)) {
      throw new Error(`AxisView: minimumZoom (${minimumZoom}) must be above 0 and at most maximumZoom (${maximumZoom}).`)
    }

    this.scale = scale
    this.clamp = clamp
    this.minimumZoom = minimumZoom
    this.maximumZoom = maximumZoom
    this.drawn = domain === undefined && scale.domain === undefined ? new Map() : null
    this.base = domain ?? scale.domain ?? [scale.inverse(0), scale.inverse(1)]
    this.applyDomain(this.base)
    this.startPosition = this.baseStart
    this.endPosition = this.baseEnd
  }

  /** The value at the start of the axis (left, or bottom). */
  get start(): number {
    return this.scale.inverse(this.startPosition)
  }

  /** The value at the end of the axis (right, or top). */
  get end(): number {
    return this.scale.inverse(this.endPosition)
  }

  /** The whole of the data, as given to the constructor or `setDomain`. */
  get domain(): Domain {
    return this.base
  }

  /** Whether the domain is what the marks draw, because none was given. */
  get isAutomatic(): boolean {
    return this.drawn !== null
  }

  /** How many times closer than the whole domain the view is. */
  get zoom(): number {
    return (this.baseEnd - this.baseStart) / (this.endPosition - this.startPosition)
  }

  /** Calls `listener` after every change. Returns a function that removes it. */
  subscribe = (listener: AxisViewListener): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** `version`, as a stable function for `useSyncExternalStore`. */
  getVersion = (): number => this.version

  /** Replaces the whole domain. A view that showed all of it shows all of the new one; a zoomed one stays where it is. */
  setDomain(domain: Domain): void {
    this.drawn = null
    this.changeDomain(domain)
  }

  /**
   * Says what a plot draws in a view that was given no domain: its domain is what all of them draw. A `Plot` calls it, with
   * null once it no longer uses the view.
   */
  fit(plot: object, range: Domain | null): void {
    if (this.drawn === null) return

    if (range === null) this.drawn.delete(plot)
    else this.drawn.set(plot, range)

    let lowest = Infinity
    let highest = -Infinity

    for (const [low, high] of this.drawn.values()) {
      lowest = Math.min(lowest, low)
      highest = Math.max(highest, high)
    }

    // With nothing left to show, it stays where it is
    if (lowest <= highest) this.changeDomain([lowest, highest])
  }

  protected changeDomain(domain: Domain): void {
    if (domain[0] === this.base[0] && domain[1] === this.base[1]) return

    const showedEverything = this.startPosition === this.baseStart && this.endPosition === this.baseEnd

    this.applyDomain(domain)
    this.base = domain

    if (showedEverything) this.move(this.baseStart, this.baseEnd)
    else this.moveWithinLimits(this.startPosition, this.endPosition)

    // The domain itself changed, even where the view did not
    this.notify()
  }

  /** Shows the values from `start` to `end`, within the zoom limits and, when clamped, the domain. */
  setRange(start: number, end: number): void {
    const startPosition = this.scale.forward(start)
    const endPosition = this.scale.forward(end)

    if (!Number.isFinite(startPosition) || !Number.isFinite(endPosition) || startPosition === endPosition) {
      throw new Error(`AxisView: cannot show ${start} to ${end} on a ${this.scale.name} scale.`)
    }

    if (this.moveWithinLimits(startPosition, endPosition)) this.notify()
  }

  /** Moves the view by a fraction of what it shows: 0.5 is half a screen towards the end. */
  panBy(fraction: number): void {
    const shift = (this.endPosition - this.startPosition) * fraction

    if (this.moveWithinLimits(this.startPosition + shift, this.endPosition + shift)) this.notify()
  }

  /** Zooms by `factor` (2 shows half as much) around a point of the view, from 0 (its start) to 1 (its end). */
  zoomBy(factor: number, anchorFraction = 0.5): void {
    const span = this.endPosition - this.startPosition
    const nextSpan = this.limitSpan(span / factor)
    const start = this.startPosition + (span - nextSpan) * anchorFraction

    if (this.moveWithinLimits(start, start + nextSpan)) this.notify()
  }

  /** Shows the whole domain. */
  reset(): void {
    if (this.move(this.baseStart, this.baseEnd)) this.notify()
  }

  /** Where a value sits in the view, from 0 (its start) to 1 (its end). */
  toFraction(value: number): number {
    return (this.scale.forward(value) - this.startPosition) / (this.endPosition - this.startPosition)
  }

  /** The value at a fraction of the view, from 0 (its start) to 1 (its end). */
  fromFraction(fraction: number): number {
    return this.scale.inverse(this.startPosition + (this.endPosition - this.startPosition) * fraction)
  }

  /**
   * Writes one value for a tooltip or a screen reader: a date in full, a name, or a number with the digits that matter in what the view
   * shows.
   */
  describe(value: number): string {
    return this.scale.describe?.(value) ?? describeNumber(this.round(value))
  }

  /** A value without the digits too small to see: a ten-thousandth of what the view shows, or of the value itself. */
  round(value: number): number {
    const size = Math.min(Math.abs(this.end - this.start), Math.abs(value))

    if (!Number.isFinite(size) || size === 0) return value

    // Divided, as 0.001 has no exact double and 1000 has
    const digits = 4 - Math.floor(Math.log10(size))
    const factor = 10 ** Math.abs(digits)

    return Number.isFinite(factor) ? (digits > 0 ? Math.round(value * factor) / factor : Math.round(value / factor) * factor) : value
  }

  protected applyDomain(domain: Domain): void {
    const start = this.scale.forward(domain[0])
    const end = this.scale.forward(domain[1])

    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      throw new Error(`AxisView: the domain ${domain[0]} to ${domain[1]} has no place on a ${this.scale.name} scale.`)
    }

    this.baseStart = start
    // One value alone still needs a span to divide by
    this.baseEnd = start === end ? start + 1 : end
  }

  protected limitSpan(span: number): number {
    const base = Math.abs(this.baseEnd - this.baseStart)

    return Math.sign(span) * Math.min(base / this.minimumZoom, Math.max(base / this.maximumZoom, Math.abs(span)))
  }

  protected moveWithinLimits(start: number, end: number): boolean {
    const span = this.limitSpan(end - start)
    let from = Math.abs(span - (end - start)) > 0 ? (start + end - span) / 2 : start

    if (!this.clamp) return this.move(from, from + span)

    const low = Math.min(this.baseStart, this.baseEnd)
    const high = Math.max(this.baseStart, this.baseEnd)

    if (Math.abs(span) >= high - low) {
      return this.minimumZoom < 1 ? this.move(from, from + span) : this.move(this.baseStart, this.baseEnd)
    }

    if (Math.min(from, from + span) < low) from = span > 0 ? low : low - span

    if (Math.max(from, from + span) > high) from = span > 0 ? high - span : high

    return this.move(from, from + span)
  }

  protected move(start: number, end: number): boolean {
    if (start === this.startPosition && end === this.endPosition) return false

    this.startPosition = start
    this.endPosition = end

    return true
  }

  protected notify(): void {
    this.version++
    for (const listener of this.listeners) listener()
  }
}
