import type { Plot as PlotInstance, PlotEventMap, PlotPointerEvent } from '@plotkit/three'
import { type Ref, useEffectEvent, useImperativeHandle, useLayoutEffect } from 'react'

import { useInstance } from './useInstance.js'
import { useOptions } from './useOptions.js'

/** What the pointer does over a plot, in the plot's values. */
export interface PlotPointerProps {
  /** Call `event.capture()` in it to keep the pointer for a drag of your own: the plot does not pan until it is released. */
  onPointerDown?: (event: PlotPointerEvent) => void
  onPointerMove?: (event: PlotPointerEvent) => void
  onPointerUp?: (event: PlotPointerEvent) => void
  /** A press and release without a drag between them. */
  onClick?: (event: PlotPointerEvent) => void
}

const usePlotEvent = (
  plot: PlotInstance,
  type: Exclude<keyof PlotEventMap & `plot${string}`, 'plotprepare'>,
  handler: ((event: PlotPointerEvent) => void) | undefined,
): void => {
  const handle = useEffectEvent((event: PlotPointerEvent) => handler?.(event))
  const isHandled = handler !== undefined

  useLayoutEffect(() => {
    // A plot that listens for a press keeps fingers from scrolling the page
    if (!isHandled) return

    // A new function: listeners are told apart by identity
    const listener = (event: PlotPointerEvent): void => handle(event)

    plot.addEventListener(type, listener)

    return () => plot.removeEventListener(type, listener)
  }, [plot, type, isHandled])
}

/**
 * Makes the plot of a component, keeps its options up to date and calls its pointer props.
 * @example
 *
 * @internal
 */
export const usePlotInstance = <Options extends object, Instance extends PlotInstance & { setOptions(options: Partial<Options>): void }>(
  create: (options: Options) => Instance,
  options: Options,
  { onPointerDown, onPointerMove, onPointerUp, onClick, ref }: PlotPointerProps & { ref: Ref<Instance> | undefined },
): Instance => {
  const plot = useInstance(() => create(options), [])

  useOptions(plot, options)
  usePlotEvent(plot, 'plotpointerdown', onPointerDown)
  usePlotEvent(plot, 'plotpointermove', onPointerMove)
  usePlotEvent(plot, 'plotpointerup', onPointerUp)
  usePlotEvent(plot, 'plotclick', onClick)
  useImperativeHandle(ref, () => plot, [plot])

  return plot
}
