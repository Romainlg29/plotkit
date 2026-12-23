import type { Mark } from './marks/Mark.js'

/** What the pointer is on: a mark, and which of its parts. */
export interface PlotHit {
  readonly mark: Mark
  /** The number of the sample, the cell or the part, in the order of the data. */
  readonly index: number
}

/** A point of a plot: its values, and whether it is in the area data is drawn in, or on a mark of a 3D plot. */
export interface PlotPoint {
  readonly x: number
  readonly y: number
  /** The height in a 3D plot; NaN in a flat one. */
  readonly z: number
  readonly isInside: boolean
  /** The mark there, for those whose parts can be told apart: points, slices, tiles, shapes. Lines and bars follow x instead. */
  readonly hit: PlotHit | null
}
