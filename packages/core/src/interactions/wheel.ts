import { Interaction, type InteractionOptions, type InteractionPinch, type InteractionPoint } from './Interaction.js'
import { keyboard } from './Keyboard.js'

const ZOOM_PER_WHEEL_PIXEL = 0.0015
/** A trackpad pinch arrives as a wheel with Control held and far smaller steps. */
const ZOOM_PER_PINCH_PIXEL = 0.01
/** A mouse wheel with Control really held turns further than a pinch does between two events. */
const LARGEST_PINCH_PIXELS = 50
const PIXELS_PER_LINE = 16

const readPixels = (delta: number, event: WheelEvent): number => delta * (event.deltaMode === 0 ? 1 : PIXELS_PER_LINE)

/** Browsers turn a wheel with Shift held into a sideways one. */
const readTurn = (event: WheelEvent): number => readPixels(event.deltaY === 0 ? event.deltaX : event.deltaY, event)

const isTrackpadPinch = (event: WheelEvent): boolean =>
  event.ctrlKey && Math.abs(event.deltaY) < LARGEST_PINCH_PIXELS && ![...keyboard.held.values()].includes('Control')

/** The options of a `WheelZoom`. */
export interface WheelZoomOptions extends InteractionOptions {
  /** How much a turn zooms, times the usual. Negative turns it round. Default: 1. */
  speed?: number
}

/**
 * Zooms around the pointer with the wheel. Without `keys` it takes the wheel from the page: ask for `'Mod'` where the page
 * scrolls.
 *
 * @example
 * ```ts
 * import { WheelZoom } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] })
 * // The wheel zooms time, and with Z held the values
 * plot.add(new WheelZoom({ axes: 'x' }), new WheelZoom({ axes: 'y', keys: 'z' }))
 * ```
 */
export class WheelZoom extends Interaction<WheelZoomOptions> {
  override wheel(event: WheelEvent, point: InteractionPoint): boolean {
    const axes = this.axesAt(point)

    if (axes === 'none' || isTrackpadPinch(event)) return false

    point.area.zoomAt(Math.exp(-readTurn(event) * ZOOM_PER_WHEEL_PIXEL * (this.options.speed ?? 1)), point, axes)

    return true
  }
}

/** The options of a `WheelPan`. */
export type WheelPanOptions = InteractionOptions

/**
 * Moves the view with the wheel, or with two fingers on a trackpad. With one axis, any turn of the wheel moves it.
 *
 * @example
 * ```ts
 * import { WheelPan, WheelZoom } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] })
 * plot.add(new WheelPan({ axes: 'x' }), new WheelZoom({ axes: 'x', keys: 'Mod' }))
 * ```
 */
export class WheelPan extends Interaction {
  override wheel(event: WheelEvent, point: InteractionPoint): boolean {
    const axes = this.axesAt(point)
    const isFlat = Math.abs(event.deltaX) > Math.abs(event.deltaY)

    if (axes === 'none' || point.area.polar || isTrackpadPinch(event)) return false

    if (axes === 'both') point.area.panBy(-readPixels(event.deltaX, event), -readPixels(event.deltaY, event))
    else {
      const pixels = -readPixels(isFlat ? event.deltaX : event.deltaY, event)

      point.area.panBy(pixels, pixels, axes)
    }

    return true
  }
}

/** The options of a `PinchZoom`. */
export type PinchZoomOptions = InteractionOptions

/**
 * Zooms with two fingers, on a touch screen or a trackpad. On a touch screen the view also follows them.
 *
 * @example
 * ```ts
 * import { PinchZoom } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] }).add(new PinchZoom({ axes: 'x' }))
 * ```
 */
export class PinchZoom extends Interaction {
  override wheel(event: WheelEvent, point: InteractionPoint): boolean {
    const axes = this.axesAt(point)

    if (axes === 'none' || !isTrackpadPinch(event)) return false

    point.area.zoomAt(Math.exp(-readTurn(event) * ZOOM_PER_PINCH_PIXEL), point, axes)

    return true
  }

  override pinch(pinch: InteractionPinch): boolean {
    const axes = this.axesAt(pinch)

    if (axes === 'none') return false

    pinch.area.panBy(pinch.xPixels, pinch.yPixels, axes)
    pinch.area.zoomAt(pinch.factor, pinch, axes)

    return true
  }
}
