import { type BoxSummary, type GridData, type ListedNode, type NumberList, type PointSeries, type SampleSeries, summarizeBox } from '@plotkit/core'

/** One value of a mark, to be read out and pointed at. */
export interface ReadablePart {
  /** Where the cursor goes, in the values of the mark's views. */
  readonly x: number
  readonly y: number
  /** The height in a 3D plot, or the value of a cell in a flat one. */
  readonly z?: number
  /** What it is called, said in place of its x: a slice, a node. */
  readonly name?: string
  /** Its place, where it is drawn beside it: the first of two bars that share one. Default: `x`, or `y` when it lies across. */
  readonly place?: number
  /** Whether it is a value along x at a place along y, as a bar on its side. Default: false. */
  readonly isAcross?: boolean
  /** What is said in place of its y, where that is only a place: a value, or several with their names. */
  readonly values?: readonly { readonly name?: string; readonly value: number | string }[]
}

/** What of a mark can be read value by value. Its parts have the numbers that `plot.hit` and the data have. */
export interface ReadableParts {
  /** The number of the first part, and the one after the last. */
  readonly first: number
  readonly end: number
  /** Null for one with nothing to say, such as a gap in a line. */
  readPart(index: number): ReadablePart | null
  /** The part at an x, or the nearest: to go to the same place in another series. Left out when they are in no order. */
  findNearest?(x: number): number | null
  /** How many of them a page is: a row of a grid. Default: a tenth of those on screen. */
  readonly pageLength?: number
  /** What they are read from: of two marks that draw the same samples, such as a line over its area, one is read. */
  readonly source?: object
}

/**
 * The samples of a series, as parts of the mark that draws it.
 *
 * @internal
 */
export const readSamples = (series: SampleSeries, readPart?: (index: number, x: number, y: number) => ReadablePart | null): ReadableParts => ({
  first: series.firstIndex,
  end: series.endIndex,
  source: series,
  readPart: index => {
    const [x, y] = [series.getX(index), series.getY(index)]

    if (Number.isNaN(x) || Number.isNaN(y)) return null

    return readPart === undefined ? { x, y } : readPart(index, x, y)
  },
  ...(series.sorted && { findNearest: (x: number) => series.findNearest(x) }),
})

/**
 * What is said of a bar or an area that starts somewhere of its own: the value it was given, or both its ends.
 *
 * @internal
 */
export const readSpan = ({
  index,
  end,
  base,
  values,
}: {
  index: number
  end: number
  base: number | NumberList | undefined
  values: NumberList | undefined
}): Pick<ReadablePart, 'values'> => {
  const value = values?.[index]

  if (value !== undefined) return { values: [{ value }] }

  return base === undefined || typeof base === 'number' ? {} : { values: [{ value: base[index]! }, { value: end }] }
}

/**
 * As many parts as a list has.
 *
 * @internal
 */
export const readList = (length: number, readPart: (index: number) => ReadablePart | null): ReadableParts => ({ first: 0, end: length, readPart })

/**
 * The nodes of a tree, by name and value. `place` says where each is; null for one that is not drawn.
 *
 * @internal
 */
export const readNodes = (
  nodes: readonly Pick<ListedNode, 'node' | 'value'>[],
  place: (index: number) => readonly [x: number, y: number] | null,
  format?: (value: number) => string,
): ReadableParts =>
  readList(nodes.length, index => {
    const { node, value } = nodes[index]!
    const at = place(index)

    return at === null ? null : { x: at[0], y: at[1], name: node.name.replace('\n', ', '), values: [{ value: format?.(value) ?? value }] }
  })

/**
 * How the values of each group spread, at its median.
 *
 * @internal
 */
export const readBoxes = (groups: readonly (NumberList | BoxSummary)[], places: NumberList | undefined): ReadableParts =>
  readList(groups.length, index => {
    const group = groups[index]!
    const box = 'median' in group ? group : summarizeBox(group)

    if (box === null) return null

    return {
      x: places?.[index] ?? index,
      y: box.median,
      values: [
        { name: 'median', value: box.median },
        { name: 'quartiles', value: box.lowerQuartile },
        { value: box.upperQuartile },
        { name: 'whiskers', value: box.low },
        { value: box.high },
      ],
    }
  })

/**
 * The cells of a grid, row by row from the bottom.
 *
 * @internal
 */
export const readCells = (grid: GridData, placeColumn: (column: number) => number, placeRow: (row: number) => number): ReadableParts => ({
  ...readList(grid.columns * grid.rows, index => {
    const [column, row] = [index % grid.columns, Math.floor(index / grid.columns)]
    const value = grid.getValue(column, row)

    return Number.isNaN(value) ? null : { x: placeColumn(column), y: placeRow(row), z: value }
  }),
  pageLength: grid.columns,
  source: grid,
})

/**
 * The points of a series in space.
 *
 * @internal
 */
export const readPoints = (series: PointSeries): ReadableParts => ({
  first: series.firstIndex,
  end: series.endIndex,
  source: series,
  readPart: index => {
    const slot = series.getSlot(index)
    const [x, y, z] = [series.x[slot]!, series.y[slot]!, series.z[slot]!]

    return Number.isNaN(x + y + z) ? null : { x, y, z }
  },
})
