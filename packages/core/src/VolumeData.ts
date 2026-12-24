import { GridData } from './GridData.js'
import type { NumberList } from './SampleSeries.js'
import type { Domain } from './scale.js'

/** The size of a `VolumeData`, and what it holds. */
export interface VolumeDataOptions {
  /** How many values there are along x, along y and up. */
  columns: number
  rows: number
  layers: number
  /**
   * `columns * rows * layers` of them: a row along x, then the rows of the bottom layer, then the layers above. A 32-bit array is read in
   * place, others are copied. A NaN leaves a hole. Default: no values.
   */
  values?: NumberList
}

/** Parts of a volume between its places, for `createVolumeData`. */
export interface VolumeArea {
  readonly xRange: Domain
  readonly yRange: Domain
  readonly zRange: Domain
}

/**
 * Values on an even grid through space, for a `VolumeMark` or an `IsosurfaceMark`: a scan, a simulation, a function of three numbers.
 *
 * @example
 * ```ts
 * import { VolumeData } from '@plotkit/core'
 * const size = 32
 * const values = Float32Array.from({ length: size ** 3 }, () => Math.random())
 * const volume = new VolumeData({ columns: size, rows: size, layers: size, values })
 * ```
 */
export class VolumeData {
  readonly columns: number
  readonly rows: number
  readonly layers: number
  /** Row by row, then layer by layer from the bottom. After writing to it, call `touch()`. */
  readonly values: Float32Array<ArrayBuffer>
  /** Grows with every change. */
  version = 0
  protected knownRange: { version: number; range: Domain | null } | null = null
  protected readonly listeners = new Set<() => void>()

  constructor({ columns, rows, layers, values }: VolumeDataOptions) {
    if (![columns, rows, layers].every(count => Number.isInteger(count) && count > 1)) {
      throw new Error(`VolumeData: columns, rows and layers must be whole numbers above 1, not ${columns}, ${rows} and ${layers}.`)
    }

    this.columns = columns
    this.rows = rows
    this.layers = layers
    if (values !== undefined) this.checkLength(values)

    this.values =
      values instanceof Float32Array && values.buffer instanceof ArrayBuffer ? (values as Float32Array<ArrayBuffer>) : new Float32Array(columns * rows * layers)
    if (values === undefined) this.values.fill(Number.NaN)
    else if (values !== this.values) this.values.set(values)
  }

  /** Calls `listener` after every change. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** Replaces every value. */
  setValues(values: NumberList): void {
    this.checkLength(values)
    this.values.set(values)
    this.touch()
  }

  /** Says that numbers of `values` were changed in place. */
  touch(): void {
    this.version++
    for (const listener of this.listeners) listener()
  }

  /** The value at a place of the grid, or between places; NaN outside, and next to a hole. */
  getValue(column: number, row: number, layer: number): number {
    const { columns, rows, layers, values } = this

    if (!(column >= 0 && column <= columns - 1 && row >= 0 && row <= rows - 1 && layer >= 0 && layer <= layers - 1)) return Number.NaN

    // The last place has none after it
    const left = Math.min(columns - 2, Math.floor(column))
    const front = Math.min(rows - 2, Math.floor(row))
    const bottom = Math.min(layers - 2, Math.floor(layer))
    const [across, away, up] = [column - left, row - front, layer - bottom]
    let value = 0

    for (let corner = 0; corner < 8; corner++) {
      const [isRight, isBack, isTop] = [corner & 1, (corner >> 1) & 1, corner >> 2]
      const share = (isRight === 1 ? across : 1 - across) * (isBack === 1 ? away : 1 - away) * (isTop === 1 ? up : 1 - up)

      if (share > 0) value += share * values[((bottom + isTop) * rows + front + isBack) * columns + left + isRight]!
    }

    return value
  }

  /** The values across it at one place along an axis, as a grid for a heatmap or a surface laid flat. Its rows go up along the later axis. */
  slice(axis: 'x' | 'y' | 'z', place: number): GridData {
    const { columns, rows, layers } = this
    const [across, up] = { x: [rows, layers], y: [columns, layers], z: [columns, rows] }[axis] as [number, number]
    const read = {
      x: (i: number, j: number) => this.getValue(place, i, j),
      y: (i: number, j: number) => this.getValue(i, place, j),
      z: (i: number, j: number) => this.getValue(i, j, place),
    }[axis]
    const values = Float32Array.from({ length: across * up }, (_value, i) => read(i % across, Math.floor(i / across)))

    return new GridData({ columns: across, rows: up, values })
  }

  /** The lowest and highest value, or null without any. */
  readRange(): Domain | null {
    const { version, knownRange } = this

    if (knownRange?.version === version) return knownRange.range

    let lowest = Infinity
    let highest = -Infinity

    // A NaN compares false
    for (const value of this.values) {
      if (value < lowest) lowest = value

      if (value > highest) highest = value
    }

    const range: Domain | null = lowest <= highest ? [lowest, highest] : null

    this.knownRange = { version, range }

    return range
  }

  protected checkLength({ length }: NumberList): void {
    const { columns, rows, layers } = this

    if (length !== columns * rows * layers) {
      throw new Error(`VolumeData: ${columns} columns, ${rows} rows and ${layers} layers need ${columns * rows * layers} values, not ${length}.`)
    }
  }
}

/**
 * The values of a function of x, y and z, from the first of each range to the last.
 *
 * @example
 * ```ts
 * import { createVolumeData } from '@plotkit/core'
 * import { IsosurfaceMark } from '@plotkit/three'
 * const area = { xRange: [-2, 2], yRange: [-2, 2], zRange: [-2, 2] } as const
 * const data = createVolumeData((x, y, z) => x * x + y * y + z * z, { ...area, columns: 40, rows: 40, layers: 40 })
 * const ball = new IsosurfaceMark({ data, ...area, levels: [1] })
 * ```
 */
export const createVolumeData = (
  compute: (x: number, y: number, z: number) => number,
  { columns, rows, layers, xRange, yRange, zRange }: VolumeArea & Pick<VolumeDataOptions, 'columns' | 'rows' | 'layers'>,
): VolumeData => {
  const volume = new VolumeData({ columns, rows, layers })
  const place = (range: Domain, i: number, count: number): number => range[0] + ((range[1] - range[0]) * i) / (count - 1)
  let written = 0

  for (let layer = 0; layer < layers; layer++) {
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        volume.values[written++] = compute(place(xRange, column, columns), place(yRange, row, rows), place(zRange, layer, layers))
      }
    }
  }

  return volume
}
