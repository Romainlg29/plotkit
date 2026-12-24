import { AxisView, type AxisViewOptions, createCategoryScale, type Domain, linearScale } from '@plotkit/core'

/**
 * The values along an axis: from one to another (`[0, 100]`), names in a row (`['Mon', 'Tue']`), the options of a view, or a
 * view shared with other plots, which then move together.
 */
export type PlotAxis = AxisView | AxisViewOptions | Domain | readonly string[]

const isNames = (axis: PlotAxis): axis is readonly string[] => Array.isArray(axis) && typeof axis[0] === 'string'

const readViewOptions = (axis: Exclude<PlotAxis, AxisView>): AxisViewOptions => {
  if (isNames(axis)) return { scale: createCategoryScale(axis) }

  return Array.isArray(axis) ? { domain: axis as unknown as Domain } : (axis as AxisViewOptions)
}

/**
 * The view an option asks for: the plot's own one so far, moved to the new domain, when it can still serve.
 * @example
 *
 * @internal
 */
export const resolveView = (axis: PlotAxis = {}, previous: AxisView | null = null): AxisView => {
  if (axis instanceof AxisView) return axis

  const options = readViewOptions(axis)
  const { domain, scale } = options

  if (previous === null || (scale === undefined ? previous.scale !== linearScale : scale !== previous.scale)) return new AxisView(options)

  previous.transition = options.transition ?? false
  if (domain === undefined) return previous.isAutomatic ? previous : new AxisView(options)

  previous.setDomain(domain)

  return previous
}
