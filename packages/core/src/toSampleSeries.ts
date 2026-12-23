import { SampleSeries, type NumberList } from './SampleSeries.js'

/** Data for a mark: a series, `x` and `y` arrays (and `values`, a third number to colour or filter by), y values alone (x is their index), or `[x, y]` pairs. */
export type SampleData =
  | SampleSeries
  | { readonly x: NumberList; readonly y: NumberList; readonly values?: NumberList }
  | NumberList
  | readonly (readonly [x: number, y: number])[]

const converted = new WeakMap<object, SampleSeries>()

const isPairs = (data: ArrayLike<unknown>): data is readonly (readonly [number, number])[] => data.length > 0 && typeof data[0] !== 'number'

const convert = (data: Exclude<SampleData, SampleSeries>): SampleSeries => {
  if (!('length' in data)) return new SampleSeries(data.values === undefined ? { x: data.x, y: data.y } : { x: data.x, y: data.y, values: data.values })

  if (!isPairs(data)) return new SampleSeries({ y: data as NumberList })

  const x = new Float64Array(data.length)
  const y = new Float64Array(data.length)

  for (let i = 0; i < data.length; i++) {
    x[i] = data[i]![0]
    y[i] = data[i]![1]
  }

  return new SampleSeries({ x, y })
}

/**
 * The series for any form of data. The same array or object always gives the same series, so marks that draw it share its
 * levels of detail. Arrays are read in place: after writing to one, call `touch()` on its series.
 *
 * @example
 * ```ts
 * import { toSampleSeries } from '@plotkit/core'
 * const values = [3, 1, 4, 1, 5]
 * console.log(toSampleSeries(values) === toSampleSeries(values)) // true
 * ```
 */
export const toSampleSeries = (data: SampleData): SampleSeries => {
  if (data instanceof SampleSeries) return data

  let series = converted.get(data)

  if (series === undefined) {
    series = convert(data)
    converted.set(data, series)
  }

  return series
}
