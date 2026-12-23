import type { PlotFrame3D } from '../PlotFrame.js'

/** Room for the end of a short text. */
const EDGE_PIXELS = 6

/**
 * Whether the middle of a text stands on its plot: zooming in moves some of them out, over the plots beside it.
 * @example
 *
 * @internal
 */
export const isInPlot = ({ x, y }: { readonly x: number; readonly y: number }, { width, height }: PlotFrame3D): boolean =>
  x >= EDGE_PIXELS && x <= width - EDGE_PIXELS && y >= EDGE_PIXELS && y <= height - EDGE_PIXELS
