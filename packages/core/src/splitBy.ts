import type { NumberList } from './SampleSeries.js'

/** Lists that go together, one entry each per sample. */
export type SampleColumns = Readonly<Record<string, NumberList>>

/** What of some data has one name. */
export interface DataGroup<Data> {
  readonly name: string
  /** The same kind of data as the whole, with only what is in the group. */
  readonly data: Data
  /** The numbers its entries have in the whole. */
  readonly indices: readonly number[]
}

/** What tells the group of each row: the name of a field, or a function. */
export type GroupKey<Row> = (keyof Row & string) | ((row: Row, index: number) => string | number)

/** How `splitBy` lists the groups. */
export interface SplitOptions {
  /** Which groups there are, in their order; one without data is there too, and data with another name is left out. Default: as they come. */
  names?: readonly string[]
}

const listIndices = (length: number, readName: (index: number) => string, names: readonly string[] | undefined): Map<string, number[]> => {
  const groups = new Map<string, number[]>(names?.map(name => [name, []]))

  for (let i = 0; i < length; i++) {
    const name = readName(i)
    const group = groups.get(name)

    if (group !== undefined) group.push(i)
    else if (names === undefined) groups.set(name, [i])
  }

  return groups
}

const pick = (values: NumberList, indices: readonly number[]): Float64Array => Float64Array.from(indices, index => values[index]!)

interface SplitBy {
  <Row extends object>(rows: readonly Row[], by: GroupKey<Row>, options?: SplitOptions): DataGroup<readonly Row[]>[]
  <Columns extends SampleColumns>(
    columns: Columns,
    by: ArrayLike<string | number>,
    options?: SplitOptions,
  ): DataGroup<{ readonly [Name in keyof Columns]: Float64Array }>[]
}

const splitRows = <Row extends object>(rows: readonly Row[], by: GroupKey<Row>, names?: readonly string[]): DataGroup<readonly Row[]>[] => {
  const readName = (i: number): string => String(typeof by === 'function' ? by(rows[i]!, i) : rows[i]![by])

  return Array.from(listIndices(rows.length, readName, names), ([name, indices]) => ({ name, indices, data: indices.map(index => rows[index]!) }))
}

const splitColumns = (columns: SampleColumns, by: ArrayLike<string | number>, names?: readonly string[]): DataGroup<SampleColumns>[] => {
  for (const [name, values] of Object.entries(columns)) {
    if (values.length !== by.length) throw new Error(`splitBy: ${name} has ${values.length} values and there are ${by.length} names: give a name per value.`)
  }

  return Array.from(
    listIndices(by.length, i => String(by[i]), names),
    ([name, indices]) => ({ name, indices, data: Object.fromEntries(Object.entries(columns).map(([key, values]) => [key, pick(values, indices)])) }),
  )
}

/**
 * Splits data into groups by a name: rows by one of their fields, or lists such as `x` and `y` by another list. Draw each group in a mark
 * or a chart of its own.
 *
 * @example
 * ```ts
 * import { pickColumns, splitBy } from '@plotkit/core'
 * import { LineMark } from '@plotkit/three'
 * const rows = [{ city: 'Brest', day: 1, load: 12 }, { city: 'Lyon', day: 1, load: 18 }, { city: 'Brest', day: 2, load: 14 }]
 * const lines = splitBy(rows, 'city').map(({ name, data }) => new LineMark({ name, data: pickColumns(data, { x: 'day', y: 'load' }) }))
 * const [left, right] = splitBy({ x: [1, 2, 3], y: [5, 6, 7] }, ['left', 'right', 'left'])
 * console.log(left?.data.y, right?.data.y) // 5 and 7, 6
 * ```
 */
export const splitBy: SplitBy = (data: readonly object[] | SampleColumns, by: unknown, { names }: SplitOptions = {}): DataGroup<never>[] =>
  (Array.isArray(data)
    ? splitRows(data as readonly object[], by as GroupKey<object>, names)
    : splitColumns(data as SampleColumns, by as ArrayLike<string>, names)) as DataGroup<never>[]
