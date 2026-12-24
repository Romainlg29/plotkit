import type { InteractionArea } from './InteractionArea.js'
import { DragInteraction, DragPan, type DragOptions } from './drag.js'
import type { DefaultInteractionOptions } from './defaults.js'
import { Interaction, type InteractionDrag, type InteractionOptions, type InteractionPoint } from './Interaction.js'
import { isPressOf, type KeyBinding } from './keys.js'
import { DoubleClickReset } from './press.js'
import { PinchZoom, WheelZoom } from './wheel.js'

const DEGREES_PER_PIXEL = 0.4

/** The options of a `DragOrbit`. */
export interface DragOrbitOptions extends Omit<DragOptions, 'axes'> {
  /** How far a drag turns, times the usual. Default: 1. */
  speed?: number
}

/**
 * Turns a 3D plot with the pointer. In a flat plot it leaves the drag to the others.
 *
 * @example
 * ```ts
 * import { DragOrbit, DragPan, WheelZoom } from '@plotkit/core'
 * import { Plot3D } from '@plotkit/three'
 * const plot = new Plot3D().add(new DragOrbit({ button: 'middle' }), new DragPan(), new WheelZoom({ keys: 'z' }))
 * ```
 */
export class DragOrbit extends DragInteraction<DragOptions & DragOrbitOptions> {
  constructor(options: DragOrbitOptions = {}) {
    super(options)
  }

  override drag(event: PointerEvent, { area, x: startX, y: startY }: InteractionPoint): InteractionDrag | null {
    const { orbit } = area

    if (orbit === null || !this.hasButton(event)) return null

    const degrees = DEGREES_PER_PIXEL * (this.options.speed ?? 1)
    let [x, y] = [startX, startY]

    return {
      move: (xPixels, yPixels) => {
        // The plot follows the pointer, so the reader goes the other way
        orbit.turnBy((x - xPixels) * degrees, (yPixels - y) * degrees)
        x = xPixels
        y = yPixels
      },
    }
  }
}

/** The options of a `KeyOrbit`. Set a direction to `[]` for no key. */
export interface KeyOrbitOptions {
  /** Default: `'ArrowLeft'`. */
  left?: KeyBinding
  /** Default: `'ArrowRight'`. */
  right?: KeyBinding
  /** Default: `'ArrowUp'`. */
  up?: KeyBinding
  /** Default: `'ArrowDown'`. */
  down?: KeyBinding
  /** How far one press moves the reader. Default: 10. */
  stepDegrees?: number
}

/**
 * Moves the reader around a 3D plot with keys.
 *
 * @example
 * ```ts
 * import { createOrbitInteractions, KeyOrbit } from '@plotkit/core'
 * import { Plot3D } from '@plotkit/three'
 * const plot = new Plot3D().add(...createOrbitInteractions(), new KeyOrbit({ left: 'a', right: 'd', up: 'w', down: 's' }))
 * ```
 */
export class KeyOrbit extends Interaction<KeyOrbitOptions & InteractionOptions> {
  constructor(options: KeyOrbitOptions = {}) {
    super(options)
  }

  override keyDown(event: KeyboardEvent, { orbit }: InteractionArea): boolean {
    const { left = 'ArrowLeft', right = 'ArrowRight', up = 'ArrowUp', down = 'ArrowDown', stepDegrees = 10 } = this.options
    const across = Number(isPressOf(right, event)) - Number(isPressOf(left, event))
    const upwards = Number(isPressOf(up, event)) - Number(isPressOf(down, event))

    if ((across === 0 && upwards === 0) || orbit === null) return false

    orbit.turnBy(across * stepDegrees, upwards * stepDegrees, orbit.transition)

    return true
  }
}

/**
 * What a 3D plot does when it is given no interaction: dragging turns it, the right button or Shift moves it, the wheel and two
 * fingers zoom, a double click resets. Add them next to your own to keep them.
 *
 * @example
 * ```ts
 * import { createOrbitInteractions, KeyOrbit } from '@plotkit/core'
 * import { Plot3D } from '@plotkit/three'
 * const plot = new Plot3D().add(...createOrbitInteractions({ wheelKeys: 'Mod' }), new KeyOrbit())
 * ```
 */
export const createOrbitInteractions = ({ wheelKeys }: Pick<DefaultInteractionOptions, 'wheelKeys'> = {}): Interaction[] => [
  new DragOrbit(),
  new DragPan({ button: 'right' }),
  new DragPan({ keys: 'Shift' }),
  new WheelZoom(wheelKeys === undefined ? {} : { keys: wheelKeys }),
  new PinchZoom(),
  new DoubleClickReset(),
]
