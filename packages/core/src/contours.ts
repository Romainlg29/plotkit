import type { GridData } from './GridData.js'

/** Which edges of a cell a line joins, for each set of corners above the level: 0 bottom, 1 right, 2 top, 3 left. */
const EDGE_PAIRS: readonly (readonly number[])[] = [
  [],
  [3, 0],
  [0, 1],
  [3, 1],
  [1, 2],
  [3, 0, 1, 2],
  [0, 2],
  [3, 2],
  [2, 3],
  [2, 0],
  [0, 1, 2, 3],
  [2, 1],
  [1, 3],
  [1, 0],
  [0, 3],
  [],
]

/** How far from one corner to the next the level lies. */
const crossing = (from: number, to: number, level: number): number => (level - from) / (to - from)

/**
 * The lines of a grid where its values cross a level, as separate pieces: x and y of both ends, in columns and rows from
 * the middle of the bottom left cell. A `ContourMark` draws them.
 *
 * @example
 * ```ts
 * import { GridData, traceContour } from '@plotkit/core'
 * const grid = new GridData({ columns: 2, rows: 2, values: [0, 1, 0, 1] })
 * console.log(traceContour(grid, 0.5)) // [0.5, 0, 0.5, 1]
 * ```
 */
export const traceContour = (grid: GridData, level: number): number[] => {
  const pieces: number[] = []

  for (let row = 0; row + 1 < grid.rows; row++) {
    for (let column = 0; column + 1 < grid.columns; column++) traceCell(pieces, readCell(grid, column, row), { column, row, level })
  }

  return pieces
}

/** The values of a cell's corners, anticlockwise from the bottom left. */
type CellCorners = readonly [bottomLeft: number, bottomRight: number, topRight: number, topLeft: number]

const readCell = (grid: GridData, column: number, row: number): CellCorners => [
  grid.getValue(column, row),
  grid.getValue(column + 1, row),
  grid.getValue(column + 1, row + 1),
  grid.getValue(column, row + 1),
]

const traceCell = (pieces: number[], corners: CellCorners, { column, row, level }: { column: number; row: number; level: number }): void => {
  if (corners.some(value => Number.isNaN(value))) return

  const [bottomLeft, bottomRight, topRight, topLeft] = corners
  const shape = corners.reduce((bits, value, i) => bits + (value > level ? 2 ** i : 0), 0)

  for (const edge of EDGE_PAIRS[shape]!) {
    if (edge === 0) pieces.push(column + crossing(bottomLeft, bottomRight, level), row)
    else if (edge === 1) pieces.push(column + 1, row + crossing(bottomRight, topRight, level))
    else if (edge === 2) pieces.push(column + crossing(topLeft, topRight, level), row + 1)
    else pieces.push(column, row + crossing(bottomLeft, topLeft, level))
  }
}
