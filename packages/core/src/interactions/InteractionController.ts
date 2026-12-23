import type { InteractionArea } from './InteractionArea.js'
import type { Interaction, InteractionDrag } from './Interaction.js'
import { keyboard, type KeyListener } from './Keyboard.js'
import { countHeldKeys } from './keys.js'

/** A plot under the pointer, and what can be done to it. */
export interface InteractionTarget {
  readonly area: InteractionArea
  readonly interactions: readonly Interaction[]
}

/** The options of an `InteractionController`. */
export interface InteractionControllerOptions {
  /** What to listen on. */
  element: HTMLElement
  /** The plot at a point of the element, in CSS pixels from its top left; null when there is none. */
  findTarget(xPixels: number, yPixels: number): InteractionTarget | null
  /** The plot for keys pressed while the element has the focus and the pointer is elsewhere. */
  findFocused?(): InteractionTarget | null
}

interface HeldPointer {
  x: number
  y: number
}

/** A press that moves further is a drag, not a click. */
const CLICK_PIXELS = 4

const isNear = ({ x, y }: HeldPointer, event: PointerEvent): boolean => Math.max(Math.abs(event.offsetX - x), Math.abs(event.offsetY - y)) <= CLICK_PIXELS

/** The interactions whose keys are held, those that need the most keys first. */
const listReady = (interactions: readonly Interaction[], event: MouseEvent): Interaction[] =>
  interactions
    .map(interaction => ({ interaction, count: countHeldKeys(interaction.keys, event, keyboard.held) }))
    .filter(({ count }) => count >= 0)
    .toSorted((first, second) => second.count - first.count)
    .map(({ interaction }) => interaction)

/**
 * Gives the events of an element to the interactions of the plots on it: the first that takes one is the only one to get it.
 * A plot canvas makes its own.
 *
 * @example
 * ```ts
 * import { AxisView, InteractionArea, InteractionController, WheelZoom } from '@plotkit/core'
 * const x = new AxisView({ domain: [0, 100] })
 * const area = new InteractionArea({ x, y: new AxisView({ domain: [0, 1] }), left: 0, top: 0, right: 300, bottom: 200 })
 * const target = { area, interactions: [new WheelZoom({ keys: 'Alt' })] }
 * const controller = new InteractionController({ element: document.createElement('div'), findTarget: () => target })
 * controller.dispose()
 * ```
 */
export class InteractionController implements KeyListener {
  protected readonly element: HTMLElement
  protected readonly findTarget: InteractionControllerOptions['findTarget']
  protected readonly findFocused: () => InteractionTarget | null
  protected readonly pointers = new Map<number, HeldPointer>()
  /** The plot the first pointer went down on: it keeps the gesture until the last one is up. */
  protected target: InteractionTarget | null = null
  protected currentDrag: InteractionDrag | null = null
  /** Where the only pointer went down, as long as it can still be a click. */
  protected pressed: { target: InteractionTarget; at: HeldPointer } | null = null
  protected hovered: HeldPointer | null = null
  /** Whether the last press took the right button: its menu opens only once the button is up, on some systems. */
  protected tookRightButton = false

  constructor({ element, findTarget, findFocused = () => null }: InteractionControllerOptions) {
    this.element = element
    this.findTarget = findTarget
    this.findFocused = findFocused
    element.addEventListener('pointerdown', this.onPointerDown)
    element.addEventListener('pointermove', this.onPointerMove)
    element.addEventListener('pointerup', this.onPointerUp)
    element.addEventListener('pointercancel', this.onPointerCancel)
    element.addEventListener('lostpointercapture', this.onPointerCancel)
    element.addEventListener('pointerleave', this.onPointerLeave)
    element.addEventListener('contextmenu', this.onContextMenu)
    element.addEventListener('wheel', this.onWheel, { passive: false })
    element.addEventListener('dblclick', this.onDoubleClick)
    keyboard.add(this)
  }

  dispose(): void {
    const { element } = this

    element.removeEventListener('pointerdown', this.onPointerDown)
    element.removeEventListener('pointermove', this.onPointerMove)
    element.removeEventListener('pointerup', this.onPointerUp)
    element.removeEventListener('pointercancel', this.onPointerCancel)
    element.removeEventListener('lostpointercapture', this.onPointerCancel)
    element.removeEventListener('pointerleave', this.onPointerLeave)
    element.removeEventListener('contextmenu', this.onContextMenu)
    element.removeEventListener('wheel', this.onWheel)
    element.removeEventListener('dblclick', this.onDoubleClick)
    keyboard.remove(this)
    this.cancel()
  }

  isPointedAt(): boolean {
    return this.hovered !== null
  }

  isFocused(): boolean {
    return document.activeElement === this.element
  }

  onKeyDown(event: KeyboardEvent): boolean {
    if (event.key === 'Escape' && this.currentDrag !== null) {
      this.cancel()

      return true
    }

    const { hovered } = this
    const target = hovered === null ? this.findFocused() : this.findTarget(hovered.x, hovered.y)

    if (target === null) return false

    const point = hovered === null ? null : { area: target.area, x: hovered.x, y: hovered.y }

    if (target.interactions.some(interaction => interaction.keyDown?.(event, target.area, point) === true)) return true

    // Space also scrolls the page: not while it is held for the plot under the pointer
    return hovered !== null && event.key === ' ' && target.interactions.some(({ keys }) => keys !== undefined && countHeldKeys(keys, event, keyboard.held) > 0)
  }

  /** Ends what is being dragged, as if it had not been. */
  protected cancel(): void {
    this.currentDrag?.cancel?.()
    this.currentDrag = null
    this.pressed = null
    this.pointers.clear()
    this.target = null
  }

  protected readonly onPointerDown = (event: PointerEvent): void => {
    const x = event.offsetX
    const y = event.offsetY

    this.hovered = { x, y }
    this.tookRightButton = false
    this.pressed = null
    if (this.pointers.size === 0) {
      this.target = this.findTarget(x, y)
      if (this.target === null) return

      if (event.button === 0) this.pressed = { target: this.target, at: { x, y } }

      this.currentDrag = this.startDrag(this.target, event, { x, y })
      this.tookRightButton = event.button === 2 && this.currentDrag !== null
      if (this.currentDrag === null && event.pointerType === 'mouse') return
    } else if (this.pointers.size === 1) {
      this.currentDrag?.cancel?.()
      this.currentDrag = null
    } else return

    this.element.setPointerCapture?.(event.pointerId)
    this.pointers.set(event.pointerId, { x, y })
  }

  protected startDrag({ area, interactions }: InteractionTarget, event: PointerEvent, at: HeldPointer): InteractionDrag | null {
    const point = { area, ...at }

    for (const interaction of listReady(interactions, event)) {
      const drag = interaction.drag?.(event, point) ?? null

      if (drag !== null) return drag
    }

    return null
  }

  protected readonly onPointerMove = (event: PointerEvent): void => {
    const pointer = this.pointers.get(event.pointerId)
    const x = event.offsetX
    const y = event.offsetY

    this.hovered = { x, y }
    if (this.pointers.size === 0) this.showCursor(x, y)

    if (pointer === undefined || this.target === null) return

    const other = this.findOtherPointer(event.pointerId)

    if (other === null) this.currentDrag?.move(x, y)
    else this.pinch(this.target, { before: { ...pointer }, now: { x, y }, other }, event)

    pointer.x = x
    pointer.y = y
  }

  /** Says what a press would do. It stays as it is while something is dragged. */
  protected showCursor(x: number, y: number): void {
    const { style } = this.element
    const target = this.findTarget(x, y)
    let cursor = ''

    for (const interaction of target?.interactions ?? []) {
      cursor = interaction.readCursor?.({ area: target!.area, x, y }) ?? ''
      if (cursor !== '') break
    }

    if (style.cursor !== cursor) style.cursor = cursor
  }

  protected pinch(
    { area, interactions }: InteractionTarget,
    { before, now, other }: { before: HeldPointer; now: HeldPointer; other: HeldPointer },
    event: PointerEvent,
  ): void {
    const measure = (point: HeldPointer): number => Math.max(1, Math.sqrt((point.x - other.x) ** 2 + (point.y - other.y) ** 2))
    const pinch = {
      area,
      factor: measure(now) / measure(before),
      x: (now.x + other.x) / 2,
      y: (now.y + other.y) / 2,
      // Half the pointer's move: the other end of the pinch stays
      xPixels: (now.x - before.x) / 2,
      yPixels: (now.y - before.y) / 2,
    }

    listReady(interactions, event).some(interaction => interaction.pinch?.(pinch) === true)
  }

  protected readonly onPointerUp = (event: PointerEvent): void => {
    const { pressed } = this

    this.pressed = null
    this.release(event)
    // After the drag that started with it, which selects nothing when it is this short
    if (pressed !== null && isNear(pressed.at, event)) this.click(pressed.target, event)
  }

  protected click({ area, interactions }: InteractionTarget, event: PointerEvent): void {
    listReady(interactions, event).some(interaction => interaction.click?.(event, { area, x: event.offsetX, y: event.offsetY }) === true)
  }

  protected release(event: PointerEvent): void {
    if (!this.pointers.delete(event.pointerId)) return

    // Before the browser says that the capture is over, which cancels what is left
    const { currentDrag, target } = this
    const [remaining] = this.pointers.values()

    this.currentDrag = remaining === undefined || target === null ? null : this.startDrag(target, event, remaining)
    if (remaining === undefined) this.target = null

    currentDrag?.end?.()
    if (event.pointerType === 'touch') this.hovered = null
  }

  protected readonly onPointerCancel = (event: PointerEvent): void => {
    if (this.pointers.has(event.pointerId)) this.cancel()
  }

  protected readonly onPointerLeave = (): void => {
    this.hovered = null
  }

  /** The right button opens no menu where it drags. */
  protected readonly onContextMenu = (event: MouseEvent): void => {
    if (this.tookRightButton) event.preventDefault()
  }

  protected readonly onWheel = (event: WheelEvent): void => {
    const point = { x: event.offsetX, y: event.offsetY }
    const target = this.findTarget(point.x, point.y)

    if (target === null) return

    if (listReady(target.interactions, event).some(interaction => interaction.wheel?.(event, { area: target.area, ...point }) === true)) event.preventDefault()
  }

  protected readonly onDoubleClick = (event: MouseEvent): void => {
    const point = { x: event.offsetX, y: event.offsetY }
    const target = this.findTarget(point.x, point.y)

    if (target !== null) listReady(target.interactions, event).some(interaction => interaction.doubleClick?.(event, { area: target.area, ...point }) === true)
  }

  protected findOtherPointer(pointerId: number): HeldPointer | null {
    for (const [id, pointer] of this.pointers) if (id !== pointerId) return pointer

    return null
  }
}

/**
 * The CSS `touch-action` that leaves the page what the interactions of a canvas do not use, so that it still scrolls.
 *
 * @example
 * ```ts
 * import { readTouchAction, WheelZoom } from '@plotkit/core'
 * readTouchAction([new WheelZoom()]) // 'pan-x pan-y': no finger drags anything here
 * ```
 */
export const readTouchAction = (interactions: Iterable<Interaction>): string => {
  let takesX = false
  let takesY = false
  let isEmpty = true

  for (const { touchAxes } of interactions) {
    isEmpty = false
    if (touchAxes === 'both' || touchAxes === 'x') takesX = true

    if (touchAxes === 'both' || touchAxes === 'y') takesY = true
  }

  if (isEmpty) return 'auto'

  if (takesX && takesY) return 'none'

  if (takesX) return 'pan-y'

  return takesY ? 'pan-x' : 'pan-x pan-y'
}
