import { AxisView } from '@plotkit/core'
import { type PlotAxis, resolveView } from '@plotkit/three'
import { useLayoutEffect, useRef } from 'react'

import { isSameOption } from './changedOptions.js'
import { useInstance } from './useInstance.js'

/** What of an axis takes another view when it changes; all else moves the one there is, which keeps the reader's zoom. */
const readKind = (axis: PlotAxis = {}): unknown => {
  if (axis instanceof AxisView) return axis

  if (Array.isArray(axis)) return typeof axis[0] === 'string' ? JSON.stringify(axis) : 'domain'

  const { domain, scale } = axis as Exclude<PlotAxis, AxisView | readonly unknown[]>

  return scale ?? (domain === undefined ? 'automatic' : 'domain')
}

/**
 * One view for several plots, from what one plot takes as `x` or `y`.
 * @example
 *
 * @internal
 */
export const useSharedView = (axis: PlotAxis | undefined): AxisView => {
  const view = useInstance(() => resolveView(axis), [readKind(axis)])
  const applied = useRef({ view, axis })

  useLayoutEffect(() => {
    const { view: previous, axis: previousAxis } = applied.current

    applied.current = { view, axis }
    if (view === previous && !isSameOption(previousAxis, axis)) resolveView(axis, view)
  })

  return view
}
