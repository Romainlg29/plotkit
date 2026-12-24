import type { AxisView, Domain, Scale } from '@plotkit/core'

import type { Mark, MarkExtent } from './marks/Mark.js'

/** A plot, as far as its views go. */
interface ViewedPlot {
  readonly x: AxisView
  readonly y: AxisView
  /** Only a 3D plot has one. */
  readonly z?: AxisView
}

/** What a plot told each automatic view, to take it back from those it no longer uses. */
const fitted = new WeakMap<ViewedPlot, Set<AxisView>>()

const X_PADDING = 0
const Y_PADDING = 0.05
/** A range that starts where its scale has no place, such as 0 on a logarithmic one, shows this many times less than its end. */
const DECADES = 1000

const padEdge = (value: number, position: number, scale: Scale): number => (value === 0 ? 0 : scale.inverse(position))

/** A range with some room past its ends, as a fraction of how long it looks. Null when the scale has no place for it. */
const padRange = ([low, high]: Domain, padding: number, scale: Scale): Domain | null => {
  const end = scale.forward(high)
  const start = Number.isFinite(scale.forward(low)) ? scale.forward(low) : scale.forward(high / DECADES)

  if (!Number.isFinite(start) || !Number.isFinite(end)) return null

  // One value alone stands in the middle of a range as long as 1
  const room = start === end ? 0.5 : (end - start) * padding

  if (room === 0) return [scale.inverse(start), high]

  return [padEdge(low, start - room, scale), padEdge(high, end + room, scale)]
}

const include = (ranges: Map<AxisView, [number, number]>, view: AxisView, range: Domain | null | undefined, padding: number): void => {
  if (!view.isAutomatic || range === null || range === undefined) return

  const padded = padRange(range, padding, view.scale)

  if (padded === null) return

  const known = ranges.get(view)

  if (known === undefined) ranges.set(view, [padded[0], padded[1]])
  else {
    known[0] = Math.min(known[0], padded[0])
    known[1] = Math.max(known[1], padded[1])
  }
}

const hasAutomaticView = ({ x, y, z }: Partial<ViewedPlot>): boolean => [x, y, z].some(view => view?.isAutomatic === true)

/**
 * Gives the views that have no domain of their own what the marks draw.
 *
 * @internal
 */
export const fitViews = (plot: ViewedPlot, marks: readonly Mark[]): void => {
  const used = marks.map(mark => mark.views)

  if (![plot, ...used].some(views => hasAutomaticView(views))) return

  const ranges = new Map<AxisView, [number, number]>()

  for (const [i, mark] of marks.entries()) {
    // Switched off, it leaves its room to the others
    if (!mark.visible) continue

    const { x = plot.x, y = plot.y } = used[i]!
    const extent: MarkExtent | null = mark.readFittedExtent({ x: x.scale, y: y.scale })

    if (extent === null) continue

    include(ranges, x, extent.x, extent.xPadding ?? X_PADDING)
    include(ranges, y, extent.y, extent.yPadding ?? Y_PADDING)
    if (plot.z !== undefined) include(ranges, plot.z, extent.z, extent.zPadding ?? Y_PADDING)
  }

  const previous = fitted.get(plot)

  fitted.set(plot, new Set(ranges.keys()))
  for (const view of previous ?? []) if (!ranges.has(view)) view.fit(plot, null)

  for (const [view, range] of ranges) view.fit(plot, range)
}

/**
 * Takes a plot out of the views it was fitted to.
 *
 * @internal
 */
export const releaseViews = (plot: ViewedPlot): void => {
  for (const view of fitted.get(plot) ?? []) view.fit(plot, null)

  fitted.delete(plot)
}
