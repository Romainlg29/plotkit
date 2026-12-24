import type { GridData } from './GridData.js'
import type { NumberList } from './SampleSeries.js'
import type { Domain } from './scale.js'
import type { VolumeArea } from './VolumeData.js'

/** A vector at any place: its parts along x and along y, or null where there is none. */
export type VectorFunction = (x: number, y: number) => readonly [alongX: number, alongY: number] | null

/** Vectors at places, one per entry. */
export interface VectorData {
  readonly x: NumberList
  readonly y: NumberList
  /** How far each goes along x, and along y. */
  readonly alongX: NumberList
  readonly alongY: NumberList
}

/** Vectors at places in space, one per entry. */
export interface VectorData3D extends VectorData {
  readonly z: NumberList
  readonly alongZ: NumberList
}

/** Vectors everywhere: a function of the place, or two grids of the same size with their parts along x and along y. */
export type VectorField = VectorFunction | { readonly alongX: GridData; readonly alongY: GridData }

/** Where a field is read. */
export interface FieldArea {
  /** From the left edge of the first column to the right edge of the last, as for a heatmap. */
  readonly xRange: Domain
  readonly yRange: Domain
}

const mix = (from: number, to: number, fraction: number): number => from + (to - from) * fraction

/** The value between the middles of the cells around a place; that of the nearest ones past the outer middles. */
const readBetween = (grid: GridData, across: number, up: number): number => {
  const column = Math.min(grid.columns - 1, Math.max(0, across * grid.columns - 0.5))
  const row = Math.min(grid.rows - 1, Math.max(0, up * grid.rows - 0.5))
  const [left, bottom] = [Math.floor(column), Math.floor(row)]
  const [right, top] = [Math.min(grid.columns - 1, left + 1), Math.min(grid.rows - 1, bottom + 1)]

  return mix(
    mix(grid.getValue(left, bottom), grid.getValue(right, bottom), column - left),
    mix(grid.getValue(left, top), grid.getValue(right, top), column - left),
    row - bottom,
  )
}

/**
 * A function for any form of field, which gives null outside its area.
 *
 * @internal
 */
export const readField = (field: VectorField, { xRange, yRange }: FieldArea): VectorFunction => {
  if (typeof field !== 'function' && (field.alongX.columns !== field.alongY.columns || field.alongX.rows !== field.alongY.rows)) {
    const { alongX, alongY } = field

    throw new Error(`VectorField: both grids need the same size, not ${alongX.columns} by ${alongX.rows} and ${alongY.columns} by ${alongY.rows}.`)
  }

  return (x, y) => {
    const across = (x - xRange[0]) / (xRange[1] - xRange[0])
    const up = (y - yRange[0]) / (yRange[1] - yRange[0])

    if (!(across >= 0 && across <= 1 && up >= 0 && up <= 1)) return null

    const vector = typeof field === 'function' ? field(x, y) : ([readBetween(field.alongX, across, up), readBetween(field.alongY, across, up)] as const)

    return vector === null || !Number.isFinite(vector[0] + vector[1]) ? null : vector
  }
}

/**
 * Reads a field at the middles of even columns and rows, for the arrows of a `VectorMark`.
 *
 * @example
 * ```ts
 * import { sampleVectorField } from '@plotkit/core'
 * import { VectorMark } from '@plotkit/three'
 * const data = sampleVectorField((x, y) => [-y, x], { xRange: [-1, 1], yRange: [-1, 1], columns: 20, rows: 20 })
 * const arrows = new VectorMark({ data })
 * ```
 */
export const sampleVectorField = (
  field: VectorField,
  { columns, rows, ...area }: FieldArea & { readonly columns: number; readonly rows: number },
): VectorData => {
  const { xRange, yRange } = area
  const read = readField(field, area)
  const [x, y, alongX, alongY] = [0, 1, 2, 3].map(() => new Float64Array(columns * rows)) as [Float64Array, Float64Array, Float64Array, Float64Array]

  for (let i = 0; i < columns * rows; i++) {
    x[i] = mix(xRange[0], xRange[1], ((i % columns) + 0.5) / columns)
    y[i] = mix(yRange[0], yRange[1], (Math.floor(i / columns) + 0.5) / rows)
    const vector = read(x[i]!, y[i]!)

    alongX[i] = vector?.[0] ?? Number.NaN
    alongY[i] = vector?.[1] ?? Number.NaN
  }

  return { x, y, alongX, alongY }
}

/**
 * The same for a field through space, for the arrows of a `Vector3DMark`.
 *
 * @example
 * ```ts
 * import { sampleVectorField3D } from '@plotkit/core'
 * import { Vector3DMark } from '@plotkit/three'
 * const area = { xRange: [-1, 1], yRange: [-1, 1], zRange: [0, 1], columns: 8, rows: 8, layers: 4 } as const
 * const arrows = new Vector3DMark({ data: sampleVectorField3D((x, y, z) => [-y, x, z], area) })
 * ```
 */
export const sampleVectorField3D = (
  field: (x: number, y: number, z: number) => readonly [alongX: number, alongY: number, alongZ: number] | null,
  { columns, rows, layers, xRange, yRange, zRange }: VolumeArea & { readonly columns: number; readonly rows: number; readonly layers: number },
): VectorData3D => {
  const count = columns * rows * layers
  const createList = (): Float64Array => new Float64Array(count)
  const data = { x: createList(), y: createList(), z: createList(), alongX: createList(), alongY: createList(), alongZ: createList() }

  for (let i = 0; i < count; i++) {
    const x = mix(xRange[0], xRange[1], ((i % columns) + 0.5) / columns)
    const y = mix(yRange[0], yRange[1], ((Math.floor(i / columns) % rows) + 0.5) / rows)
    const z = mix(zRange[0], zRange[1], (Math.floor(i / (columns * rows)) + 0.5) / layers)
    const vector = field(x, y, z)

    data.x[i] = x
    data.y[i] = y
    data.z[i] = z
    data.alongX[i] = vector?.[0] ?? Number.NaN
    data.alongY[i] = vector?.[1] ?? Number.NaN
    data.alongZ[i] = vector?.[2] ?? Number.NaN
  }

  return data
}
