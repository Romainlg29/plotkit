import { GridData, type NumberList, type PointData, PointSeries, type SampleData, SampleSeries, toPointSeries, toSampleSeries } from '@plotkit/core'

/** The value of an option part of the way from one to another, from 0 to 1. Another object at each call, unless it can say that it changed. */
export type Mix = (progress: number) => unknown

/** What a mix needs to know of the two sides. */
export interface MixContext {
  /** Which part each new one was, by number: -1 for one that was not there. Null when they keep their numbers. */
  readonly match: Int32Array | null
  /** What a part that was not there grows from. Null for one that is there at once. */
  readonly entry: number | NumberList | null
}

/** Makes the mix of two values of an option: null when nothing moves between them, or nothing can. */
export type MixCreator = (from: unknown, to: unknown, context: MixContext) => Mix | null

/** What an option holds, which says how it moves. A function for anything else. */
export type MovingKind = 'samples' | 'points' | 'numbers' | 'columns' | 'grid' | 'places' | MixCreator

type NumberMix = (progress: number) => Float64Array

/** More than this at once would cost more than a frame has. */
const MOST_PARTS = 100_000

const isList = (value: unknown): value is NumberList => typeof value === 'object' && value !== null && 'length' in value

const readEntry = ({ entry }: MixContext, index: number, value: number): number => {
  if (entry === null) return value

  return typeof entry === 'number' ? entry : (entry[index] ?? value)
}

/** Where each number of a list starts. A gap has no start, nor has one that a gap was in place of. */
const listStarts = (from: NumberList | number | undefined, to: NumberList, context: MixContext): Float64Array | null => {
  const match = context.match?.length === to.length ? context.match : null
  const starts = new Float64Array(to.length)
  let isOther = false

  for (let i = 0; i < to.length; i++) {
    const place = match === null ? i : match[i]!
    const known = typeof from === 'number' ? from : from?.[place]
    const start = known ?? readEntry(context, i, to[i]!)

    starts[i] = Number.isNaN(start) ? to[i]! : start
    isOther ||= starts[i] !== to[i] && !Number.isNaN(to[i]!)
  }

  return isOther ? starts : null
}

const mixLists = (from: NumberList | number | undefined, to: NumberList, context: MixContext): NumberMix | null => {
  if (to.length > MOST_PARTS) return null

  const starts = listStarts(from, to, context)

  if (starts === null) return null

  const between = new Float64Array(to.length)

  return progress => {
    for (let i = 0; i < between.length; i++) between[i] = starts[i]! + (to[i]! - starts[i]!) * progress

    // The same memory as another object: marks tell new numbers by that
    return between.subarray()
  }
}

/** Mixes some lists that go together, or null when none of them moves. */
const mixTogether = <Name extends string>(
  from: Partial<Record<Name, NumberList>>,
  to: Partial<Record<Name, NumberList>>,
  readContext: (name: Name) => MixContext,
): ((progress: number) => Record<Name, NumberList>) | null => {
  const names = Object.keys(to) as Name[]
  const mixes = names.map(name => {
    const list = to[name]

    return isList(list) ? mixLists(from[name], list, readContext(name)) : null
  })

  if (mixes.every(mix => mix === null)) return null

  return progress => Object.fromEntries(names.map((name, i) => [name, mixes[i]?.(progress) ?? to[name]])) as Record<Name, NumberList>
}

const numbers: MixCreator = (from, to, context) => {
  const start = from as NumberList | number | undefined

  if (typeof to === 'number') {
    if (isList(start)) return null

    const first = start ?? readEntry(context, 0, to)

    return first === to || Number.isNaN(first) || Number.isNaN(to) ? null : progress => first + (to - first) * progress
  }

  return isList(to) ? mixLists(start, to, context) : null
}

const listSamples = (series: SampleSeries): { x: NumberList; y: NumberList; values?: NumberList } => {
  const list = (read: (index: number) => number): Float64Array => Float64Array.from({ length: series.length }, (_value, i) => read(series.firstIndex + i))

  return {
    x: list(index => series.getX(index)),
    y: list(index => series.getY(index)),
    ...(series.hasValues && { values: list(index => series.getValue(index)) }),
  }
}

const samples: MixCreator = (from, to, context) => {
  const [first, last] = [from === undefined ? new SampleSeries({ y: [] }) : toSampleSeries(from as SampleData), toSampleSeries(to as SampleData)]

  // A stream moves by itself
  if (first === last || first.capacity !== null || last.capacity !== null || last.length > MOST_PARTS) return null

  const mix = mixTogether(listSamples(first), listSamples(last), name => (name === 'y' ? context : { ...context, entry: null }))

  return mix && (progress => new SampleSeries(mix(progress)))
}

const points: MixCreator = (from, to, context) => {
  if (from instanceof GridData || to instanceof GridData) return grid(from, to, context)

  const [first, last] = [from === undefined ? new PointSeries({ x: [], y: [], z: [] }) : toPointSeries(from as PointData), toPointSeries(to as PointData)]

  if (first === last || first.capacity !== null || last.capacity !== null) return null

  const readLists = ({ x, y, z }: PointSeries): Record<'x' | 'y' | 'z', NumberList> => ({ x, y, z })
  const mix = mixTogether(readLists(first), readLists(last), name => (name === 'z' ? context : { ...context, entry: null }))

  return mix && (progress => new PointSeries(mix(progress)))
}

const listCells = (data: GridData): Float64Array =>
  Float64Array.from({ length: data.columns * data.rows }, (_value, i) => data.getValue(i % data.columns, Math.floor(i / data.columns)))

const grid: MixCreator = (from, to, context) => {
  if (!(to instanceof GridData) || from === to) return null

  const isSame = from instanceof GridData && from.columns === to.columns && from.rows === to.rows

  if (from !== undefined && !isSame) return null

  const mix = mixLists(isSame ? listCells(from) : undefined, listCells(to), { ...context, match: null })

  if (mix === null) return null

  // One for the whole way, as each has a texture
  const between = new GridData({ columns: to.columns, rows: to.rows })

  return progress => {
    between.setValues(mix(progress))

    return between
  }
}

const columns: MixCreator = (from, to, context) => mixTogether((from ?? {}) as Record<string, NumberList>, to as Record<string, NumberList>, () => context)

const COORDINATES = ['x', 'y', 'z'] as const

/** A list of objects that stand at an x and a y, such as labels: they move, and all else is as in the new ones. */
const places: MixCreator = (from, to, context) => {
  type Place = Partial<Record<(typeof COORDINATES)[number], number>>
  const [first, last] = [(from ?? []) as readonly Place[], to as readonly Place[]]
  const readLists = (list: readonly Place[]): Record<string, number[]> =>
    Object.fromEntries(COORDINATES.map(name => [name, list.map(place => place[name] ?? Number.NaN)]))
  const mix = mixTogether(readLists(first), readLists(last), () => context)

  return (
    mix &&
    (progress => {
      const { x, y, z } = mix(progress)

      return last.map((place, i) => ({ ...place, x: x![i]!, y: y![i]!, ...(place.z !== undefined && { z: z![i]! }) }))
    })
  )
}

const creators = { samples, points, numbers, columns, grid, places } as const

/**
 * The mix of two values of an option, from what it holds.
 *
 * @example
 *
 * @internal
 */
export const createMix = (kind: MovingKind, ...sides: Parameters<MixCreator>): Mix | null => {
  // An option that is taken away goes at once
  if (sides[1] === undefined || sides[1] === null) return null

  return typeof kind === 'function' ? kind(...sides) : creators[kind](...sides)
}

/**
 * The number that each key had before, or -1.
 *
 * @example
 *
 * @internal
 */
export const matchKeys = (previous: ArrayLike<string | number>, next: ArrayLike<string | number>): Int32Array => {
  const places = new Map<string | number, number>()

  for (let i = 0; i < previous.length; i++) places.set(previous[i]!, i)

  return Int32Array.from({ length: next.length }, (_value, i) => places.get(next[i]!) ?? -1)
}
