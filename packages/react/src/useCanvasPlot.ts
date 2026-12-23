import type { Plot } from '@plotkit/three'
import { type Ref, useLayoutEffect } from 'react'

import { usePlotCanvas } from './contexts.js'
import { type PlotPointerProps, usePlotInstance } from './usePlotInstance.js'

/**
 * A plot that stands on the canvas around its component for as long as that is mounted.
 * @example
 *
 * @internal
 */
export const useCanvasPlot = <Options extends object, Instance extends Plot & { setOptions(options: Partial<Options>): void }>(
  create: (options: Options) => Instance,
  options: Options,
  pointer: PlotPointerProps & { ref: Ref<Instance> | undefined },
): Instance => {
  const canvas = usePlotCanvas()
  const plot = usePlotInstance(create, options, pointer)

  useLayoutEffect(() => {
    canvas.add(plot)

    return () => {
      canvas.remove(plot)
    }
  }, [canvas, plot])

  return plot
}
