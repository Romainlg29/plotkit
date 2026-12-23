import type { NumberList } from './SampleSeries.js'
import type { Domain } from './scale.js'

/** What an empty cell of a grid holds: far below any real value, and safe in a shader, where NaN is not. @internal */
export const EMPTY_CELL = -3e38
/** Below this a cell is empty: 32-bit floats do not hold -3e38 exactly. */
const EMPTY_BELOW = -1e38

/**
 * The options of a `GridData`.
 *
 * @example
 * ```ts
 * import { GridData } from '@plotkit/core'
 * const grid = new GridData({ columns: 2, rows: 2, values: [1, 2, 3, 4] })
 * ```
 */
export interface GridDataOptions {
  columns: number
  rows: number
  /** Row by row from the bottom of the plot, `columns * rows` of them; copied. Default: no values. */
  values?: NumberList
}

/**
 * The values of a heatmap, on an even grid of columns and rows. `appendRow` scrolls it: the new row goes on top and the
 * oldest leaves, and only that row is sent to the GPU. That is a waterfall or a spectrogram. NaN leaves a cell empty.
 *
 * @example
 * ```ts
 * import { GridData } from '@plotkit/core'
 * const waterfall = new GridData({ columns: 1024, rows: 512 })
 * waterfall.appendRow(new Float32Array(1024))
 * ```
 */
export class GridData {
  readonly columns: number
  readonly rows: number
  /** The cells, row by row. The bottom row of the plot is number `firstRow`, and rows wrap around. */
  readonly values: Float32Array<ArrayBuffer>
  /** Grows when every value may have changed. */
  version = 0
  /** How many rows were ever appended. */
  appendedRows = 0
  protected knownRange: { version: number; rows: number; range: Domain | null } | null = null
  protected readonly listeners = new Set<() => void>()

  constructor({ columns, rows, values }: GridDataOptions) {
    if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || rows < 1) {
      throw new Error(`GridData: columns and rows must be whole numbers above 0, not ${columns} and ${rows}.`)
    }

    this.columns = columns
    this.rows = rows
    this.values = new Float32Array(columns * rows).fill(EMPTY_CELL)
    if (values !== undefined) this.setValues(values)
  }

  /** The row of `values` at the bottom of the plot. */
  get firstRow(): number {
    return this.appendedRows % this.rows
  }

  /** Calls `listener` after every change. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** Replaces every value, row by row from the bottom. */
  setValues(values: NumberList): void {
    if (values.length !== this.values.length) {
      throw new Error(`GridData: ${this.columns} columns and ${this.rows} rows need ${this.values.length} values, not ${values.length}.`)
    }

    this.appendedRows = 0
    this.write(values, 0)
    this.version++
    this.changed()
  }

  /** Adds a row on top and drops the bottom one. */
  appendRow(values: NumberList): void {
    if (values.length !== this.columns) throw new Error(`GridData: a row needs ${this.columns} values, not ${values.length}.`)

    this.write(values, this.firstRow * this.columns)
    this.appendedRows++
    this.changed()
  }

  /** Says that numbers of `values` were changed in place. */
  touch(): void {
    this.version++
    this.changed()
  }

  /** The value of a cell, counted from the bottom left of the plot; NaN when it is empty or outside. */
  getValue(column: number, row: number): number {
    if (column < 0 || column >= this.columns || row < 0 || row >= this.rows) return Number.NaN

    const value = this.values[((row + this.firstRow) % this.rows) * this.columns + column]!

    return value < EMPTY_BELOW ? Number.NaN : value
  }

  /** The lowest and highest value, or null when every cell is empty. */
  readRange(): Domain | null {
    const { version, appendedRows: rows, knownRange } = this

    if (knownRange?.version === version && knownRange.rows === rows) return knownRange.range

    let lowest = Infinity
    let highest = -Infinity

    for (const value of this.values) {
      if (value < EMPTY_BELOW) continue

      lowest = Math.min(lowest, value)
      highest = Math.max(highest, value)
    }

    const range: Domain | null = lowest <= highest ? [lowest, highest] : null

    this.knownRange = { version, rows, range }

    return range
  }

  protected write(source: NumberList, offset: number): void {
    for (let i = 0; i < source.length; i++) {
      const value = source[i]!

      this.values[offset + i] = Number.isNaN(value) ? EMPTY_CELL : value
    }
  }

  protected changed(): void {
    for (const listener of this.listeners) listener()
  }
}
