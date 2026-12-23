import type { NumberList } from './SampleSeries.js'

/** What a column of rows holds: numbers, or dates, which become milliseconds since 1970. */
type ColumnValue = number | Date | null | undefined

/** Names of the fields of a row that hold a number or a date. */
export type ColumnName<Row> = { [Name in keyof Row]-?: Row[Name] extends ColumnValue ? Name : never }[keyof Row] & string

const known = new WeakMap<object, Map<string, { readonly x: Float64Array; readonly y: Float64Array }>>()

const toNumber = (value: ColumnValue): number => {
  if (value instanceof Date) return value.getTime()

  return value ?? Number.NaN
}

/**
 * Two fields of a list of rows as the `data` of a mark: what an API or a database answers, without a loop. The same rows give
 * the same columns, so calling it in a render costs nothing. A missing value leaves a gap.
 *
 * @example
 * ```ts
 * import { pickColumns } from '@plotkit/core'
 * import { LineMark } from '@plotkit/three'
 * const rows = [{ day: new Date('2026-01-01'), load: 12 }, { day: new Date('2026-01-02'), load: 18 }]
 * const line = new LineMark({ data: pickColumns(rows, { x: 'day', y: 'load' }) })
 * ```
 */
export const pickColumns = <Row extends object>(
  rows: readonly Row[],
  names: { x: ColumnName<Row>; y: ColumnName<Row> },
): { readonly x: Float64Array; readonly y: Float64Array } => {
  const key = JSON.stringify([names.x, names.y])
  let columns = known.get(rows)

  if (columns === undefined) {
    columns = new Map()
    known.set(rows, columns)
  }

  let picked = columns.get(key)

  if (picked === undefined) {
    picked = {
      x: Float64Array.from(rows, row => toNumber(row[names.x] as ColumnValue)),
      y: Float64Array.from(rows, row => toNumber(row[names.y] as ColumnValue)),
    }
    columns.set(key, picked)
  }

  return picked
}

/** One layer of a stack: spread it on a bar or an area mark. */
export interface StackLayer {
  /** Where each value ends, on top of those below. */
  readonly data: { readonly x: NumberList; readonly y: Float64Array }
  /** Where each value starts. */
  readonly base: Float64Array
  /** The values themselves, for screen readers. */
  readonly values: NumberList
}

/**
 * Puts lists of values on top of each other, for stacked bars and areas. Values below zero stack downwards from it.
 *
 * @example
 * ```ts
 * import { stackLayers } from '@plotkit/core'
 * import { BarMark, Plot } from '@plotkit/three'
 * const colors = ['#257de0', '#f47230']
 * const layers = stackLayers([[3, 5, 2], [1, 2, 4]])
 * const plot = new Plot({ x: ['Mon', 'Tue', 'Wed'] })
 * plot.add(...layers.map((layer, i) => new BarMark({ ...layer, fill: colors[i]! })))
 * ```
 */
export const stackLayers = (lists: readonly NumberList[], x?: NumberList): StackLayer[] => {
  const length = lists[0]?.length ?? 0
  const places = x ?? Float64Array.from({ length }, (_value, i) => i)
  const above = new Float64Array(length)
  const below = new Float64Array(length)

  return lists.map((values, layer) => {
    if (values.length !== length) {
      throw new Error(`stackLayers: every list needs as many values: the first has ${length} and number ${layer + 1} has ${values.length}.`)
    }

    const base = new Float64Array(length)
    const ends = new Float64Array(length)

    for (let i = 0; i < length; i++) {
      // A missing value takes no room
      const value = Number.isNaN(values[i]!) ? 0 : values[i]!
      const side = value < 0 ? below : above

      base[i] = side[i]!
      side[i] = side[i]! + value
      ends[i] = side[i]!
    }

    return { data: { x: places, y: ends }, base, values }
  })
}

/** Where each bar of a waterfall starts and ends. */
export interface RunningTotals {
  readonly base: Float64Array
  readonly ends: Float64Array
}

/**
 * Starts each change where the one before ended, for a waterfall. At the numbers in `totals` a bar shows the whole so far instead,
 * and its own value is not read.
 *
 * @example
 * ```ts
 * import { accumulate } from '@plotkit/core'
 * const { base, ends } = accumulate([100, 40, -30, 0], [3])
 * console.log(ends[3]) // 110
 * ```
 */
export const accumulate = (changes: NumberList, totals: readonly number[] = []): RunningTotals => {
  const base = new Float64Array(changes.length)
  const ends = new Float64Array(changes.length)
  const isTotal = new Set(totals)
  let sum = 0

  for (let i = 0; i < changes.length; i++) {
    base[i] = isTotal.has(i) ? 0 : sum
    if (!isTotal.has(i) && !Number.isNaN(changes[i]!)) sum += changes[i]!

    ends[i] = sum
  }

  return { base, ends }
}
