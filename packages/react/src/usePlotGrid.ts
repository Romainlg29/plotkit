import { PlotGrid, type PlotGridOptions } from '@plotkit/three'

import { useInstance } from './useInstance.js'
import { useOptions } from './useOptions.js'

/**
 * Rows and columns that line up the plots of a canvas, whatever room their axes need: give each `region={grid.cell(0)}`,
 * `grid.cell(1)`… Neighbours that show the same view write its axis once. For a chart per category, see `<SmallMultiples>`.
 *
 * @example
 * ```tsx
 * import { Axes, Bars, Line, Plot, PlotCanvas, useAxisView, usePlotGrid } from '@plotkit/react'
 * const Prices = ({ prices, volumes }: { prices: number[]; volumes: number[] }) => {
 *   const x = useAxisView()
 *   const grid = usePlotGrid({ rows: [3, 1] })
 *   return (
 *     <PlotCanvas>
 *       <Plot x={x} region={grid.cell(0)}><Axes x="Day" y="Price" /><Line data={prices} /></Plot>
 *       <Plot x={x} region={grid.cell(1)}><Axes x="Day" y="Volume" /><Bars data={volumes} /></Plot>
 *     </PlotCanvas>
 *   )
 * }
 * ```
 */
export const usePlotGrid = (options: PlotGridOptions = {}): PlotGrid => {
  const grid = useInstance(() => new PlotGrid(options), [])

  useOptions(grid, options)

  return grid
}
