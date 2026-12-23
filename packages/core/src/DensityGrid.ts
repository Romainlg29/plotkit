import type { AxisView } from './AxisView.js'
import type { SampleSeries } from './SampleSeries.js'
import { linearScale, type Scale } from './scale.js'

/** What a `DensityGrid` is made to fit: a series, the two views it is drawn in, and their size on screen. */
export interface DensityGridRequest {
  series: SampleSeries
  x: AxisView
  y: AxisView
  /** In pixels. */
  width: number
  height: number
  /** About how wide and high a cell is, in pixels. */
  cellSize: number
}

/** How many views wide and high the grid is, so that a pan has something to move into. */
const COVERAGE = 2
/** Cells are counted again once a zoom made them this many times larger or smaller than asked for. */
const LARGEST_STRETCH = Math.SQRT2 + 1e-6
/** The cell of a sample outside the grid. */
const OUTSIDE = -1

/**
 * How many samples fall in each cell of a grid around a view. The cells stand still in the data, so a pan and most of a zoom
 * count nothing again, and a stream counts only the samples appended and forgotten.
 *
 * @example
 * ```ts
 * import { AxisView, DensityGrid, SampleSeries } from '@plotkit/core'
 * const series = new SampleSeries({ x: [1, 1, 8], y: [2, 2, 9] })
 * const [x, y] = [new AxisView({ domain: [0, 10] }), new AxisView({ domain: [0, 10] })]
 * const grid = new DensityGrid()
 * grid.update({ series, x, y, width: 100, height: 100, cellSize: 10 })
 * console.log(grid.getCount(1.5, 2.5), grid.largest) // 2, 2
 * ```
 */
export class DensityGrid {
  columns = 0
  rows = 0
  /** Row by row from the lowest y, `columns * rows` of them. */
  counts = new Uint32Array(0)
  /** The highest count. */
  largest = 0
  /** The position of the grid's lowest corner, and the size of a cell, on the scales' own lines. */
  originX = 0
  originY = 0
  cellWidth = 1
  cellHeight = 1
  protected series: SampleSeries | null = null
  protected seriesVersion = -1
  protected seriesRewrites = -1
  protected countedTo = 0
  protected xScale: Scale = linearScale
  protected yScale: Scale = linearScale
  /** The cell of each sample of a stream, by slot: what to take away when another one is stored there. */
  protected cells = new Int32Array(0)

  /** Makes the counts fit the views. Returns whether any changed. */
  update(request: DensityGridRequest): boolean {
    const { series } = request

    if (this.isPlacedFor(request)) {
      if (series.version === this.seriesVersion) return false

      if (series.capacity !== null && series.rewrites === this.seriesRewrites) {
        this.count(series, Math.max(series.firstIndex, this.countedTo), series.endIndex)
        this.finish(series)

        return true
      }
    }

    this.place(request)
    this.countAll(series)
    this.finish(series)

    return true
  }

  /** How many samples are in the cell at an x and a y; 0 outside the grid. */
  getCount(x: number, y: number): number {
    const column = Math.floor((this.xScale.forward(x) - this.originX) / this.cellWidth)
    const row = Math.floor((this.yScale.forward(y) - this.originY) / this.cellHeight)
    const isInside = column >= 0 && column < this.columns && row >= 0 && row < this.rows

    return isInside ? this.counts[row * this.columns + column]! : 0
  }

  protected isPlacedFor({ series, x, y, width, height, cellSize }: DensityGridRequest): boolean {
    return (
      series === this.series &&
      x.scale === this.xScale &&
      y.scale === this.yScale &&
      this.columns === countCells(width, cellSize) &&
      this.rows === countCells(height, cellSize) &&
      isCovered(x, { origin: this.originX, cell: this.cellWidth, count: this.columns }, width / cellSize) &&
      isCovered(y, { origin: this.originY, cell: this.cellHeight, count: this.rows }, height / cellSize)
    )
  }

  protected place({ series, x, y, width, height, cellSize }: DensityGridRequest): void {
    this.series = series
    this.xScale = x.scale
    this.yScale = y.scale
    this.columns = countCells(width, cellSize)
    this.rows = countCells(height, cellSize)
    this.cellWidth = (Math.abs(x.endPosition - x.startPosition) * cellSize) / width
    this.cellHeight = (Math.abs(y.endPosition - y.startPosition) * cellSize) / height
    this.originX = placeOrigin(x, this.cellWidth, this.columns)
    this.originY = placeOrigin(y, this.cellHeight, this.rows)
    if (this.counts.length === this.columns * this.rows) this.counts.fill(0)
    else this.counts = new Uint32Array(this.columns * this.rows)
  }

  protected countAll(series: SampleSeries): void {
    let { firstIndex: from, endIndex: to } = series

    if (series.capacity === null) this.cells = new Int32Array(0)
    else if (this.cells.length === series.capacity) this.cells.fill(OUTSIDE)
    else this.cells = new Int32Array(series.capacity).fill(OUTSIDE)

    if (series.sorted) {
      const { xScale, originX, cellWidth, columns } = this
      const low = xScale.inverse(originX)
      const high = xScale.inverse(originX + cellWidth * columns)

      from = Math.max(from, series.findIndexAt(Math.min(low, high)) - 1)
      to = Math.min(to, series.findIndexAt(Math.max(low, high)) + 1)
    }

    this.count(series, from, to)
  }

  /** @hot */
  protected count(series: SampleSeries, from: number, to: number): void {
    const { counts, columns, rows, originX, originY, xScale, yScale } = this
    const isStream = this.cells.length > 0
    // A call per sample is most of the time that counting takes
    const isStraightX = xScale === linearScale
    const isStraightY = yScale === linearScale
    const perX = 1 / this.cellWidth
    const perY = 1 / this.cellHeight

    for (let index = from; index < to; index++) {
      const x = series.getX(index)
      const y = series.getY(index)
      const column = ((isStraightX ? x : xScale.forward(x)) - originX) * perX
      const row = ((isStraightY ? y : yScale.forward(y)) - originY) * perY
      // A NaN is in no cell
      const cell = column >= 0 && column < columns && row >= 0 && row < rows ? (row | 0) * columns + (column | 0) : OUTSIDE

      if (isStream) this.storeCell(series.getSlot(index), cell)

      if (cell !== OUTSIDE) counts[cell] = counts[cell]! + 1
    }
  }

  /** Remembers the cell of a stream's sample, and takes away the one it overwrites. @hot */
  protected storeCell(slot: number, cell: number): void {
    const { cells, counts } = this
    const forgotten = cells[slot]!

    if (forgotten !== OUTSIDE) counts[forgotten] = counts[forgotten]! - 1

    cells[slot] = cell
  }

  /** @hot */
  protected finish(series: SampleSeries): void {
    const { counts } = this
    let largest = 0

    for (let cell = 0; cell < counts.length; cell++) if (counts[cell]! > largest) largest = counts[cell]!

    this.largest = largest
    this.seriesVersion = series.version
    this.seriesRewrites = series.rewrites
    this.countedTo = series.endIndex
  }
}

const countCells = (pixels: number, cellSize: number): number => Math.max(1, Math.ceil((pixels / cellSize) * COVERAGE) + 1)

/** On a multiple of the cell, so that counting again after a pan gives the same cells. */
const placeOrigin = (view: AxisView, cell: number, count: number): number =>
  Math.floor((view.startPosition + view.endPosition) / 2 / cell - count / 2 + 0.5) * cell

/** Whether cells along an axis still cover its view, at about the size asked for: `wanted` of them across it. */
const isCovered = (view: AxisView, { origin, cell, count }: { origin: number; cell: number; count: number }, wanted: number): boolean => {
  const low = Math.min(view.startPosition, view.endPosition)
  const high = Math.max(view.startPosition, view.endPosition)
  const stretch = (cell * wanted) / (high - low)
  // Rounding must not have a view at the very edge counted for ever
  const slack = cell * 1e-6

  return low >= origin - slack && high <= origin + cell * count + slack && stretch < LARGEST_STRETCH && stretch > 1 / LARGEST_STRETCH
}
