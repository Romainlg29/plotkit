import { Plot as PlotInstance, type PlotEventMap, type PlotOptions, type PlotPointerEvent } from '@plotkit/three'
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
export const usePlotInstance = (options: PlotOptions, pointer: PlotPointerProps, ref: Ref<PlotInstance> | undefined): PlotInstance => {
  const plot = useInstance(() => new PlotInstance(options), [])

  useOptions(plot, options)
  usePlotEvent(plot, 'plotpointerdown', pointer.onPointerDown)
  usePlotEvent(plot, 'plotpointermove', pointer.onPointerMove)
  usePlotEvent(plot, 'plotpointerup', pointer.onPointerUp)
  usePlotEvent(plot, 'plotclick', pointer.onClick)
  useImperativeHandle(ref, () => plot, [plot])

  return plot
}
