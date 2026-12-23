import type { Interaction } from '@plotkit/core'
import type { Mark } from '@plotkit/three'
import { type Ref, useImperativeHandle, useLayoutEffect } from 'react'

import { usePlot } from './contexts.js'
import { useInstance } from './useInstance.js'
import { useOptions } from './useOptions.js'

/**
 * Makes a mark or an interaction once, keeps it on the plot around the component, and its options up to date.
 * @example
 *
 * @internal
 */
export const usePlotPart = <Options extends object, Instance extends (Mark | Interaction) & { setOptions(options: Partial<Options>): void }>(
  create: (options: Options) => Instance,
  options: Options,
  ref: Ref<Instance> | undefined,
): void => {
  const plot = usePlot()
  const part = useInstance(() => create(options), [])

  useOptions(part, options)
  useImperativeHandle(ref, () => part, [part])
  useLayoutEffect(() => {
    plot.add(part)

    return () => {
      plot.remove(part)
    }
  }, [plot, part])
}
