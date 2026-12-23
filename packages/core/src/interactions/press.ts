import type { InteractionArea } from './InteractionArea.js'
import { Interaction, type InteractionOptions, type InteractionPoint } from './Interaction.js'
import { type KeyBinding, isPressOf } from './keys.js'

/** The options of a `DoubleClickReset`. */
export type DoubleClickResetOptions = InteractionOptions

/**
 * Shows the whole domain again after a double click.
 *
 * @example
 * ```ts
 * import { DoubleClickReset } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] }).add(new DoubleClickReset())
 * ```
 */
export class DoubleClickReset extends Interaction {
  override doubleClick(_event: MouseEvent, point: InteractionPoint): boolean {
    const axes = this.axesAt(point)

    if (axes === 'none') return false

    point.area.reset(axes)

    return true
  }
}

/** The options of a `KeyZoom`. */
export interface KeyZoomOptions extends Pick<InteractionOptions, 'axes'> {
  /** Default: `['+', '=']`, the same key with and without Shift. */
  zoomIn?: KeyBinding
  /** Default: `['-', '_']`. */
  zoomOut?: KeyBinding
  /** How much closer one press comes. Default: 1.25. */
  factor?: number
}

/**
 * Zooms with keys, around the pointer when it is over the plot and around the middle otherwise.
 *
 * @example
 * ```ts
 * import { KeyZoom } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] }).add(new KeyZoom({ zoomIn: 'e', zoomOut: 'q', axes: 'x' }))
 * ```
 */
export class KeyZoom extends Interaction<KeyZoomOptions> {
  override keyDown(event: KeyboardEvent, area: InteractionArea, point: InteractionPoint | null): boolean {
    const { zoomIn = ['+', '='], zoomOut = ['-', '_'], factor = 1.25, axes = 'both' } = this.options
    const isIn = isPressOf(zoomIn, event)

    if (!isIn && !isPressOf(zoomOut, event)) return false

    area.zoomAt(isIn ? factor : 1 / factor, point, point === null ? axes : this.axesAt(point))

    return true
  }
}

/** The options of a `KeyPan`. Set a direction to `[]` for no key. */
export interface KeyPanOptions {
  /** Default: `'ArrowLeft'`. */
  left?: KeyBinding
  /** Default: `'ArrowRight'`. */
  right?: KeyBinding
  /** Default: `'ArrowUp'`. */
  up?: KeyBinding
  /** Default: `'ArrowDown'`. */
  down?: KeyBinding
  /** How far one press goes, as a fraction of what is shown. Default: 0.1. */
  step?: number
}

/**
 * Moves the view with keys.
 *
 * @example
 * ```ts
 * import { KeyPan } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] }).add(new KeyPan({ left: 'a', right: 'd', up: 'w', down: 's', step: 0.2 }))
 * ```
 */
export class KeyPan extends Interaction<KeyPanOptions & InteractionOptions> {
  constructor(options: KeyPanOptions = {}) {
    super(options)
  }

  override keyDown(event: KeyboardEvent, area: InteractionArea): boolean {
    const { left = 'ArrowLeft', right = 'ArrowRight', up = 'ArrowUp', down = 'ArrowDown', step = 0.1 } = this.options
    const across = Number(isPressOf(right, event)) - Number(isPressOf(left, event))
    const upwards = Number(isPressOf(up, event)) - Number(isPressOf(down, event))

    if ((across === 0 && upwards === 0) || area.polar) return false

    if (across !== 0) area.x.panBy(across * step)

    if (upwards !== 0) area.y.panBy(upwards * step)

    return true
  }
}

/** The options of a `KeyReset`. */
export interface KeyResetOptions extends Pick<InteractionOptions, 'axes'> {
  /** The key to press. Default: `'0'`. */
  press?: KeyBinding
}

/**
 * Shows the whole domain again when a key is pressed.
 *
 * @example
 * ```ts
 * import { KeyReset } from '@plotkit/core'
 * import { Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 100], y: [0, 1] }).add(new KeyReset({ press: 'Escape' }))
 * ```
 */
export class KeyReset extends Interaction<KeyResetOptions> {
  override keyDown(event: KeyboardEvent, area: InteractionArea): boolean {
    const { press = '0', axes = 'both' } = this.options

    if (!isPressOf(press, event)) return false

    area.reset(axes)

    return true
  }
}
