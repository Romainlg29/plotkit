import type { Object3DEventMap } from 'three'

import type { Plot } from './Plot.js'
import type { PlotHit } from './PlotPoint.js'

/** What a plot canvas tells a plot about the pointer: where it is in the plot's values and pixels. */
export interface PlotPointerEvent {
  readonly plot: Plot
  /** The values of the plot's views under the pointer. */
  readonly x: number
  readonly y: number
  /** The height in a 3D plot; NaN in a flat one. */
  readonly z: number
  /** The mark under the pointer and which of its parts; null for none. */
  readonly hit: PlotHit | null
  /** From the plot's top left. */
  readonly xPixels: number
  readonly yPixels: number
  /** Whether the pointer is over the area data is drawn in, rather than an axis. */
  readonly isInside: boolean
  readonly nativeEvent: PointerEvent
  /**
   * From a `plotpointerdown` listener: keeps the pointer until it is released, so that it drags what the listener chose
   * and does not pan.
   */
  capture(): void
}

/** The events of a `Plot` on a `PlotCanvas`, for `plot.addEventListener`. */
export interface PlotEventMap extends Object3DEventMap {
  plotpointerdown: PlotPointerEvent
  plotpointermove: PlotPointerEvent
  plotpointerup: PlotPointerEvent
  /** A press and release without a drag between them. */
  plotclick: PlotPointerEvent
  /** The plot was laid out and is about to be drawn: move what follows it now. */
  plotprepare: object
}
