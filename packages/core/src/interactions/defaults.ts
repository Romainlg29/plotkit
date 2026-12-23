import { DragPan } from './drag.js'
import type { Interaction, InteractionOptions } from './Interaction.js'
import type { KeyBinding } from './keys.js'
import { DoubleClickReset } from './press.js'
import { PinchZoom, WheelZoom } from './wheel.js'

/** The options of the default interactions. */
export interface DefaultInteractionOptions extends Pick<InteractionOptions, 'axes'> {
  /** Keys to hold for the wheel to zoom: without them it scrolls the page. Default: none. */
  wheelKeys?: KeyBinding
}

/**
 * What a plot does when it is given no interaction: dragging pans, the wheel and two fingers zoom, a double click resets.
 * Add them next to your own to keep them.
 *
 * @example
 * ```ts
 * import { createDefaultInteractions, KeyZoom } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] })
 * plot.add(...createDefaultInteractions({ axes: 'x' }), new KeyZoom({ axes: 'x' }))
 * ```
 */
export const createDefaultInteractions = ({ wheelKeys, ...options }: DefaultInteractionOptions = {}): Interaction[] => [
  new DragPan(options),
  new WheelZoom(wheelKeys === undefined ? options : { ...options, keys: wheelKeys }),
  new PinchZoom(options),
  new DoubleClickReset(options),
]
