import { type NumberList, type SampleData, toSampleSeries, type TransitionOptions } from '@plotkit/core'

import type { MarkExtent } from '../marks/Mark.js'
import { createMix, matchKeys, type Mix, type MovingKind } from './mixes.js'

/** How a mark goes from its data to other data. */
export interface MarkTransitionOptions extends TransitionOptions {
  /**
   * What each sample is, in the order of the data, so that it is followed when it changes places: names, numbers, or `'x'` for its own x.
   * Default: its number.
   */
  keys?: readonly string[] | NumberList | 'x'
  /** Also grows bars, areas, slices and gauges from nothing when the mark is first shown. Default: false. */
  appear?: boolean
}

/** An option of marks whose numbers can move. */
export interface MovingMarkOptions {
  /** Moves to new data over a moment, and a plot's automatic axes with it. More than 100,000 samples and streams change at once. Default: false. */
  transition?: boolean | MarkTransitionOptions
}

/** Which options of a mark move, and what each holds. */
export type MovingNames<Options> = { readonly [Name in keyof Options]?: MovingKind }

/** Two sets of options, and what is between them. */
interface MotionRequest<Options> {
  readonly from: Partial<Options>
  readonly to: Options
  /** What the mark works out by itself, such as how wide a bar is: it must not follow the samples while they pass each other. */
  readonly pins: Partial<Options>
  readonly names: MovingNames<Options>
  readEntry(name: keyof Options): number | NumberList | null
}

const readKeys = (options: object): ArrayLike<string | number> | null => {
  const { transition, data } = options as { transition?: boolean | MarkTransitionOptions; data?: SampleData }
  const keys = typeof transition === 'object' ? transition.keys : undefined

  if (keys !== 'x') return keys ?? null

  const series = toSampleSeries(data ?? [])

  return Float64Array.from({ length: series.length }, (_value, i) => series.getX(series.firstIndex + i))
}

/** What moves between two sets of options: empty when nothing does. */
const listMixes = <Options extends object>({ from, to: given, pins, names, readEntry }: MotionRequest<Options>): Map<string, Mix> => {
  const to = { ...given, ...pins }
  const [previous, next] = [readKeys(from), readKeys(to)]
  const match = previous === null || next === null ? null : matchKeys(previous, next)
  const mixes = new Map<string, Mix>()

  for (const [name, kind] of Object.entries(names) as [keyof Options & string, MovingKind][]) {
    const mix = createMix(kind, from[name], to[name], { match, entry: readEntry(name) })

    if (mix !== null) mixes.set(name, mix)
  }

  return mixes
}

/**
 * The options of a mark on their way from some to others.
 *
 * @internal
 */
export class OptionMotion<Options extends object> {
  /** What the mark was given, and will have at the end. */
  wanted: Options
  /** What it draws on both sides, for automatic axes. */
  extents: { readonly from: MarkExtent | null; readonly to: MarkExtent | null } = { from: null, to: null }
  protected progress = 0
  protected readonly to: Options
  protected readonly pins: Partial<Options>
  protected readonly mixes: Map<string, Mix>

  protected constructor({ to, pins }: MotionRequest<Options>, mixes: Map<string, Mix>) {
    this.wanted = to
    this.to = { ...to, ...pins }
    this.pins = pins
    this.mixes = mixes
  }

  /** Null when nothing moves. */
  static create<Options extends object>(request: MotionRequest<Options>): OptionMotion<Options> | null {
    const mixes = listMixes(request)

    return mixes.size === 0 ? null : new OptionMotion(request, mixes)
  }

  /** Whether other options lead to the same place, as those of a component that renders again: they are then the ones wanted. */
  accept(request: MotionRequest<Options>): boolean {
    if (listMixes({ ...request, from: this.to }).size > 0) return false

    this.wanted = request.to

    return true
  }

  /** The options at some part of the way, from 0 to 1. */
  readOptions(progress = this.progress): Options {
    this.progress = progress
    if (progress === 1) return this.wanted

    const between = Object.fromEntries([...this.mixes].map(([name, mix]) => [name, mix(progress)]))

    return { ...this.wanted, ...this.pins, ...between }
  }

  /** What the mark draws now, for automatic axes, which then move at the same pace as the data. */
  mixExtents(): MarkExtent | null {
    const { extents, progress } = this
    const { from, to } = extents

    if (from === null || to === null) return to

    const mix = (name: 'x' | 'y' | 'z'): MarkExtent['x'] => {
      const [first, last] = [from[name], to[name]]

      return first && last ? [first[0] + (last[0] - first[0]) * progress, first[1] + (last[1] - first[1]) * progress] : last
    }

    return { ...to, x: mix('x') ?? null, y: mix('y') ?? null, z: mix('z') ?? null }
  }
}
