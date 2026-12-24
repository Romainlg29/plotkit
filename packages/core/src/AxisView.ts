import { linearScale, type Domain, type Scale } from './scale.js'
import { describeNumber } from './ticks.js'
import { readTransition, Transition, type TransitionOptions } from './Transition.js'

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
  /**
   * Glides to a new domain, a range it is told to show, or the whole after a reset, and lets keys and buttons glide. What follows the
   * hand, such as a drag or the wheel, never does. Default: false.
   */
  transition?: boolean | TransitionOptions
}

/** Where a view is on its way to, as positions of its scale. */
interface Journey {
  readonly fromStart: number
  readonly fromEnd: number
  readonly toStart: number
  readonly toEnd: number
  /** Whether it comes closer at an even pace, however far it goes, instead of moving its ends evenly. */
  readonly isZoom: boolean
}

const mix = (from: number, to: number, progress: number): number => (progress === 1 ? to : from + (to - from) * progress)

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
  /** How it goes where it is told to; false for at once. */
  transition: boolean | TransitionOptions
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
  protected journey: Journey | null = null
  protected readonly runner = new Transition(progress => this.travel(progress))

  constructor({ domain, scale = linearScale, clamp = true, minimumZoom = clamp ? 1 : 0.001, maximumZoom = 1e6, transition = false }: AxisViewOptions = {}) {
    if (!(minimumZoom > 0) || !(maximumZoom >= minimumZoom)) {
      throw new Error(`AxisView: minimumZoom (${minimumZoom}) must be above 0 and at most maximumZoom (${maximumZoom}).`)
    }

    this.scale = scale
    this.transition = transition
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
  setDomain(domain: Domain, transition = this.transition): void {
    this.drawn = null
    this.changeDomain(domain, transition)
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

  protected changeDomain(domain: Domain, transition: boolean | TransitionOptions = false): void {
    if (domain[0] === this.base[0] && domain[1] === this.base[1]) return

    const [start, end] = this.readDestination(true)
    const showedEverything = start === this.baseStart && end === this.baseEnd

    this.applyDomain(domain)
    this.base = domain

    if (showedEverything) this.go(this.baseStart, this.baseEnd, transition, false)
    else this.moveWithinLimits(start, end, transition)

    // The domain itself changed, even where the view did not
    this.notify()
  }

  /** Shows the values from `start` to `end`, within the zoom limits and, when clamped, the domain. */
  setRange(start: number, end: number, transition = this.transition): void {
    const startPosition = this.scale.forward(start)
    const endPosition = this.scale.forward(end)

    if (!Number.isFinite(startPosition) || !Number.isFinite(endPosition) || startPosition === endPosition) {
      throw new Error(`AxisView: cannot show ${start} to ${end} on a ${this.scale.name} scale.`)
    }

    if (this.moveWithinLimits(startPosition, endPosition, transition)) this.notify()
  }

  /** Moves the view by a fraction of what it shows: 0.5 is half a screen towards the end. At once, unless given a transition. */
  panBy(fraction: number, transition: boolean | TransitionOptions = false): void {
    const [start, end] = this.readDestination(transition !== false)
    const shift = (end - start) * fraction

    if (this.moveWithinLimits(start + shift, end + shift, transition)) this.notify()
  }

  /** Zooms by `factor` (2 shows half as much) around a point of the view, from 0 (its start) to 1 (its end). At once, unless given a transition. */
  zoomBy(factor: number, anchorFraction = 0.5, transition: boolean | TransitionOptions = false): void {
    const [from, to] = this.readDestination(transition !== false)
    const nextSpan = this.limitSpan((to - from) / factor)
    const start = from + (to - from - nextSpan) * anchorFraction

    if (this.moveWithinLimits(start, start + nextSpan, transition)) this.notify()
  }

  /** Shows the whole domain. */
  reset(transition = this.transition): void {
    if (this.go(this.baseStart, this.baseEnd, transition)) this.notify()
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

  protected moveWithinLimits(start: number, end: number, transition: boolean | TransitionOptions = false): boolean {
    const span = this.limitSpan(end - start)
    let from = Math.abs(span - (end - start)) > 0 ? (start + end - span) / 2 : start

    if (!this.clamp) return this.go(from, from + span, transition)

    const low = Math.min(this.baseStart, this.baseEnd)
    const high = Math.max(this.baseStart, this.baseEnd)

    if (Math.abs(span) >= high - low) {
      return this.minimumZoom < 1 ? this.go(from, from + span, transition) : this.go(this.baseStart, this.baseEnd, transition)
    }

    if (Math.min(from, from + span) < low) from = span > 0 ? low : low - span

    if (Math.max(from, from + span) > high) from = span > 0 ? high - span : high

    return this.go(from, from + span, transition)
  }

  /** Where the view will stand, so that a key pressed again goes on from there, or where it is now. */
  protected readDestination(isGliding: boolean): readonly [start: number, end: number] {
    const { journey } = this

    return isGliding && journey !== null ? [journey.toStart, journey.toEnd] : [this.startPosition, this.endPosition]
  }

  /** Moves at once, or sets off. Returns whether the view moved without having said so. */
  protected go(toStart: number, toEnd: number, transition: boolean | TransitionOptions, isZoom = true): boolean {
    const options = readTransition(transition)
    const { journey, startPosition: fromStart, endPosition: fromEnd } = this

    if (options === null || (toStart === fromStart && toEnd === fromEnd)) {
      this.runner.stop()
      this.journey = null

      return this.move(toStart, toEnd)
    }

    if (journey?.toStart === toStart && journey.toEnd === toEnd) return false

    this.journey = { fromStart, fromEnd, toStart, toEnd, isZoom: isZoom && (toEnd - toStart) * (fromEnd - fromStart) > 0 }
    this.runner.run(options)

    return false
  }

  protected travel(progress: number): void {
    const { journey } = this

    if (journey === null) return

    const { fromStart, fromEnd, toStart, toEnd, isZoom } = journey
    const [from, to] = [fromEnd - fromStart, toEnd - toStart]
    // The part of the way at which the span has come as many times closer as the time says
    const part = isZoom && progress < 1 && Math.abs(to - from) > Math.abs(from) * 1e-6 ? (from * (to / from) ** progress - from) / (to - from) : progress

    if (progress === 1) this.journey = null

    if (this.move(mix(fromStart, toStart, part), mix(fromEnd, toEnd, part))) this.notify()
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
