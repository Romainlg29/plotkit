import type { Plot } from './Plot.js'
import { type GridLayout, type GriddedPlot, isCell, type PlotCell, type PlotGrid } from './PlotGrid.js'

/** How a canvas last laid out each grid that its plots are in. @internal */
export type GridLayouts = Map<PlotGrid, GridLayout>

/**
 * Puts the plots of grids in their cells, as large as the axes measured so far leave them.
 *
 * @internal
 */
export const placeCells = (plots: Iterable<Plot>, layouts: GridLayouts, size: { width: number; height: number; pixelRatio: number }): void => {
  const members = new Map<PlotGrid, Set<Plot>>()

  for (const plot of plots) {
    if (!isCell(plot.region)) continue

    const { grid } = plot.region

    members.set(grid, (members.get(grid) ?? new Set()).add(plot))
  }

  for (const grid of layouts.keys()) if (!members.has(grid)) layouts.delete(grid)

  if (size.width <= 0 || size.height <= 0) return

  for (const [grid, gridded] of members) {
    const next = grid.layOut([...gridded] as unknown as GriddedPlot[], size)
    const known = layouts.get(grid)
    const hasSameCells = known?.hasSameCells(next) ?? false
    // The same object while nothing moved: its placements tell each plot whether it did
    const layout = known !== undefined && hasSameCells && known.hasSameTracks(next) ? known : next

    layouts.set(grid, layout)
    for (const plot of gridded) plot.placeInCell(layout.place((plot.region as PlotCell).index), size.pixelRatio, !hasSameCells)
  }
}
