import type { AxisView } from '@plotkit/core'

import type { AxisEdge } from './marks/AxisMark.js'
import type { PlotMargin } from './PlotFrame.js'

/** The options of a `PlotGrid`. */
export interface PlotGridOptions {
  /** How many columns, or how wide each is next to the others: `[2, 1]`. Default: 1. */
  columns?: number | readonly number[]
  /** How many rows at least, or how high each is next to the others. Default: as many as the plots need, all as high. */
  rows?: number | readonly number[]
  /** Room between two plots, in pixels, next to what their axes need. Default: 16. */
  gap?: number
}

/** The place of a plot in a `PlotGrid`: its `region`. */
export interface PlotCell {
  readonly grid: PlotGrid
  /** Counted from the top left, row by row. */
  readonly index: number
}

/** A plot as its grid sees it. */
export interface GriddedPlot {
  readonly x: AxisView
  readonly y: AxisView
  readonly region: PlotCell
  /** What its axes and titles need around its area. */
  readonly neededMargin: Readonly<PlotMargin>
}

/** An area along one direction, and the box around it that holds its axes. */
interface Track {
  readonly boxStart: number
  readonly start: number
  readonly end: number
  readonly boxEnd: number
}

/** How a row or a column of plots is measured: what stands before and after each area. */
interface TrackRequest {
  readonly weights: readonly number[]
  readonly before: readonly number[]
  readonly after: readonly number[]
  readonly length: number
  readonly gap: number
  readonly pixelRatio: number
}

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0)

const layOutTracks = ({ weights, before, after, length, gap, pixelRatio }: TrackRequest): Track[] => {
  const free = Math.max(weights.length, length - sum(before) - sum(after) - gap * (weights.length - 1))
  const snap = (pixels: number): number => Math.round(pixels * pixelRatio) / pixelRatio
  const total = sum(weights)
  let cursor = 0

  return weights.map((weight, i) => {
    const isFirst = i === 0
    const start = cursor + before[i]!
    const end = start + (free * weight) / total
    const outside = end + after[i]!
    const track = {
      boxStart: isFirst ? 0 : snap(cursor - gap / 2),
      start: snap(start),
      end: snap(end),
      boxEnd: i === weights.length - 1 ? length : snap(outside + gap / 2),
    }

    cursor = outside + gap

    return track
  })
}

/**
 * Where a plot of a grid stands on its canvas, and which axes its neighbours have in common with it: `frame.cell`, for marks.
 *
 * @example
 * ```ts
 * import type { PlotFrame } from '@plotkit/three'
 * // Whether the plot below writes the values of x already
 * const isInside = (frame: PlotFrame) => frame.cell?.isShared('bottom', frame.x) === true
 * ```
 */
export class CellPlacement {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
  readonly margin: Readonly<PlotMargin>
  protected readonly layout: GridLayout
  protected readonly column: number
  protected readonly row: number

  constructor(layout: GridLayout, column: number, row: number) {
    const [across, down] = [layout.columns[column]!, layout.rows[row]!]

    this.layout = layout
    this.column = column
    this.row = row
    this.left = across.boxStart
    this.top = down.boxStart
    this.width = across.boxEnd - across.boxStart
    this.height = down.boxEnd - down.boxStart
    this.margin = {
      left: across.start - across.boxStart,
      right: across.boxEnd - across.end,
      top: down.start - down.boxStart,
      bottom: down.boxEnd - down.end,
    }
  }

  /** Whether the plot past an edge shows the same view, so that its axis stands for this one too. */
  isShared(edge: AxisEdge, view: AxisView): boolean {
    return this.isSharedAt(this.column, this.row, edge, view)
  }

  /**
   * Where the title of an axis goes, in pixels from the plot's own left or top: in the middle of all the plots side by side that show the
   * same view. Null for all but the first of them, which writes it.
   */
  readTitlePlace(edge: AxisEdge, view: AxisView): number | null {
    const { layout, column, row } = this
    const isAcross = edge === 'bottom' || edge === 'top'
    const writes = (step: number): boolean => {
      const [besideColumn, besideRow] = isAcross ? [column + step, row] : [column, row + step]

      return layout.showsView(besideColumn, besideRow, edge, view) && !this.isSharedAt(besideColumn, besideRow, edge, view)
    }

    if (!writes(0) || writes(-1)) return null

    let last = 0

    while (writes(last + 1)) last++

    const tracks = isAcross ? layout.columns : layout.rows
    const first = isAcross ? column : row

    return (tracks[first]!.start + tracks[first + last]!.end) / 2 - (isAcross ? this.left : this.top)
  }

  protected isSharedAt(column: number, row: number, edge: AxisEdge, view: AxisView): boolean {
    const [across, down] = STEPS[edge]

    return this.layout.showsView(column + across, row + down, edge, view)
  }
}

const STEPS = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] } as const

/**
 * Where each plot of a grid stands, for one size and set of plots.
 *
 * @internal
 */
export class GridLayout {
  readonly columns: readonly Track[]
  readonly rows: readonly Track[]
  /** By cell. Of several plots in one, which lie over each other, the first. */
  protected readonly views = new Map<number, { readonly x: AxisView; readonly y: AxisView }>()
  protected readonly placements = new Map<number, CellPlacement>()

  constructor(columns: readonly Track[], rows: readonly Track[], plots: readonly GriddedPlot[]) {
    this.columns = columns
    this.rows = rows
    for (const { x, y, region } of plots) if (!this.views.has(region.index)) this.views.set(region.index, { x, y })
  }

  /** The same object for a cell each time: another one tells a plot that it moved. */
  place(index: number): CellPlacement {
    const placement = this.placements.get(index) ?? new CellPlacement(this, index % this.columns.length, Math.floor(index / this.columns.length))

    this.placements.set(index, placement)

    return placement
  }

  /** Whether a cell has a plot whose axis along an edge is that of a view. */
  showsView(column: number, row: number, edge: AxisEdge, view: AxisView): boolean {
    if (column < 0 || column >= this.columns.length || row < 0) return false

    const views = this.views.get(row * this.columns.length + column)

    return views !== undefined && (edge === 'left' || edge === 'right' ? views.y : views.x) === view
  }

  /** Whether the canvas is as large and each cell shows what it did, so that axes need the same room. */
  hasSameCells({ columns, rows, views }: GridLayout): boolean {
    return (
      columns.length === this.columns.length &&
      rows.length === this.rows.length &&
      columns.at(-1)!.boxEnd === this.columns.at(-1)!.boxEnd &&
      rows.at(-1)!.boxEnd === this.rows.at(-1)!.boxEnd &&
      views.size === this.views.size &&
      [...this.views].every(([index, { x, y }]) => views.get(index)?.x === x && views.get(index)?.y === y)
    )
  }

  hasSameTracks({ columns, rows }: GridLayout): boolean {
    const isSameTrack = (track: Track, other: Track | undefined): boolean =>
      other !== undefined && (Object.keys(track) as (keyof Track)[]).every(name => track[name] === other[name])

    return this.columns.every((track, i) => isSameTrack(track, columns[i])) && this.rows.every((track, i) => isSameTrack(track, rows[i]))
  }
}

const listWeights = (tracks: number | readonly number[], fewest = 1): number[] => {
  const weights = typeof tracks === 'number' ? Array.from({ length: tracks }, () => 1) : [...tracks]

  while (weights.length < fewest) weights.push(1)

  return weights
}

/** What is needed at an edge of each row or column: the most of any plot in it. */
const measureTracks = (count: number, plots: readonly GriddedPlot[], readTrack: (index: number) => number, edge: AxisEdge): number[] => {
  const rooms = Array.from({ length: count }, () => 0)

  for (const { region, neededMargin } of plots) rooms[readTrack(region.index)] = Math.max(rooms[readTrack(region.index)]!, neededMargin[edge])

  return rooms
}

/**
 * Lines up plots in rows and columns on a canvas, their areas all as large whatever their axes need. Give each a cell as its `region`.
 * Where two neighbours show the same view, its axis is drawn once, on the outside.
 *
 * @example
 * ```ts
 * import { AxisView } from '@plotkit/core'
 * import { AxesMark, BarMark, LineMark, Plot, PlotCanvas, PlotGrid } from '@plotkit/three'
 * const x = new AxisView()
 * // Prices, over a volume a third as high
 * const grid = new PlotGrid({ rows: [3, 1] })
 * const prices = new Plot({ x, region: grid.cell(0) }).add(new AxesMark({ x: 'Day', y: 'Price' }), new LineMark({ data: [4, 6, 5] }))
 * const volume = new Plot({ x, region: grid.cell(1) }).add(new AxesMark({ x: 'Day', y: 'Volume' }), new BarMark({ data: [9, 2, 5] }))
 * new PlotCanvas({ container: document.querySelector<HTMLElement>('#chart')! }).add(prices, volume)
 * ```
 */
export class PlotGrid {
  protected options: PlotGridOptions
  protected readonly cells = new Map<number, PlotCell>()
  protected readonly listeners = new Set<() => void>()

  constructor(options: PlotGridOptions = {}) {
    this.options = options
    this.checkOptions()
  }

  /** The `region` of a plot, by its number from the top left, row by row. */
  cell(index: number): PlotCell {
    if (!Number.isInteger(index) || index < 0) throw new Error(`PlotGrid: cells are numbered 0, 1, 2… from the top left, not ${index}.`)

    const cell = this.cells.get(index) ?? { grid: this, index }

    this.cells.set(index, cell)

    return cell
  }

  /** Changes some options and keeps the others. */
  setOptions(options: Partial<PlotGridOptions>): void {
    this.options = { ...this.options, ...options }
    this.checkOptions()
    for (const listener of this.listeners) listener()
  }

  /** Calls `listener` after every change of the options. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** @internal */
  layOut(plots: readonly GriddedPlot[], { width, height, pixelRatio }: { width: number; height: number; pixelRatio: number }): GridLayout {
    const { columns = 1, rows = 1, gap = 16 } = this.options
    const across = listWeights(columns)
    const last = Math.max(0, ...plots.map(({ region }) => region.index))
    const down = listWeights(rows, Math.floor(last / across.length) + 1)
    const readColumn = (index: number): number => index % across.length
    const readRow = (index: number): number => Math.floor(index / across.length)
    const measure = { gap, pixelRatio }

    return new GridLayout(
      layOutTracks({
        ...measure,
        weights: across,
        length: width,
        before: measureTracks(across.length, plots, readColumn, 'left'),
        after: measureTracks(across.length, plots, readColumn, 'right'),
      }),
      layOutTracks({
        ...measure,
        weights: down,
        length: height,
        before: measureTracks(down.length, plots, readRow, 'top'),
        after: measureTracks(down.length, plots, readRow, 'bottom'),
      }),
      plots,
    )
  }

  protected checkOptions(): void {
    for (const name of ['columns', 'rows'] as const) {
      const tracks = this.options[name] ?? 1
      const isValid = typeof tracks === 'number' ? Number.isInteger(tracks) && tracks > 0 : tracks.length > 0 && tracks.every(weight => weight > 0)

      if (!isValid) throw new Error(`PlotGrid: ${name} is a whole number above 0, or the size of each next to the others, not ${JSON.stringify(tracks)}.`)
    }
  }
}

/** @internal */
export const isCell = (region: object): region is PlotCell => (region as Partial<PlotCell>).grid instanceof PlotGrid
