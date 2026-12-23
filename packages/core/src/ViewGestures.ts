import type { AxisView } from './AxisView.js'

/** Which axes a gesture moves. */
export type GestureAxes = 'both' | 'x' | 'y' | 'none'

/** A key held during a gesture. */
export type GestureKey = 'alt' | 'shift' | 'control' | 'meta'

/**
 * What the pointer, the wheel and touches do to a plot's views.
 *
 * @example
 * ```ts
 * import type { GestureOptions } from '@plotkit/core'
 * const gestures: GestureOptions = { pan: 'x', zoom: 'both', zoomKeys: { x: 'alt', y: 'shift' } }
 * ```
 */
export interface GestureOptions {
  /** Dragging. Over an axis' labels, only that axis moves. Default: `'both'`. */
  pan?: GestureAxes
  /** The wheel, a trackpad pinch and two fingers. Default: `'both'`. */
  zoom?: GestureAxes
  /** Keys that keep a zoom of both axes to one while held. Default: none. */
  zoomKeys?: { x?: GestureKey; y?: GestureKey }
  /** `'with-control'` leaves the wheel alone to scroll the page, and zooms with Control or Command held. Default: `'always'`. */
  wheel?: 'always' | 'with-control'
  /** Shows the whole domain again. Default: `'double-click'`. */
  reset?: 'double-click' | 'none'
}

/** What a gesture works on: a plot's views, and where its area lies on the element, in CSS pixels from the top left. */
export interface GestureTarget {
  readonly x: AxisView
  readonly y: AxisView
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly gestures: GestureOptions
  /** `'start'` keeps the start of the views in place in a zoom, as the centre of a polar plot. Default: `'pointer'`. */
  readonly anchor?: 'pointer' | 'start'
}

/** The options of `ViewGestures`: the element to listen on, and the plot under a point of it (null when there is none). */
export interface ViewGesturesOptions {
  element: HTMLElement
  findTarget(xPixels: number, yPixels: number, event: PointerEvent | WheelEvent | MouseEvent): GestureTarget | null
}

const ZOOM_PER_WHEEL_PIXEL = 0.0015
/** A trackpad pinch arrives as a wheel with Control held and far smaller steps. */
const ZOOM_PER_PINCH_PIXEL = 0.01
const PIXELS_PER_LINE = 16

const isKeyHeld = (event: WheelEvent, key: GestureKey | undefined): boolean => {
  if (key === undefined) return false

  switch (key) {
    case 'alt':
      return event.altKey
    case 'shift':
      return event.shiftKey
    case 'control':
      return event.ctrlKey
    case 'meta':
      return event.metaKey
  }
}

const moves = (axes: GestureAxes | undefined, axis: 'x' | 'y'): boolean => axes === undefined || axes === 'both' || axes === axis

interface HeldPointer {
  x: number
  y: number
}

/** Which axes a gesture that starts at a point moves: below the plot only x, beside it only y. */
const axesUnder = (target: GestureTarget, x: number, y: number): GestureAxes => {
  const isBeside = x < target.left || x > target.right
  const isBelow = y < target.top || y > target.bottom

  if (isBeside && isBelow) return 'none'

  if (isBeside) return 'y'

  return isBelow ? 'x' : 'both'
}

/** The same for the wheel, whose keys choose an axis. */
const axesOfWheel = (target: GestureTarget, x: number, y: number, event: WheelEvent): GestureAxes => {
  const axes = axesUnder(target, x, y)
  const { zoomKeys } = target.gestures

  if (axes !== 'both') return axes

  if (isKeyHeld(event, zoomKeys?.x)) return 'x'

  return isKeyHeld(event, zoomKeys?.y) ? 'y' : 'both'
}

/**
 * Pans and zooms the views of plots with the mouse, the wheel, a trackpad and touches. It only moves the views, so whatever
 * draws them follows; a plot canvas makes its own.
 *
 * @example
 * ```ts
 * import { AxisView, ViewGestures } from '@plotkit/core'
 * const target = { x: new AxisView({ domain: [0, 1] }), y: new AxisView({ domain: [0, 1] }), left: 0, top: 0, right: 300, bottom: 200, gestures: {} }
 * const gestures = new ViewGestures({ element: document.createElement('div'), findTarget: () => target })
 * gestures.dispose()
 * ```
 */
export class ViewGestures {
  protected readonly element: HTMLElement
  protected readonly findTarget: ViewGesturesOptions['findTarget']
  protected readonly pointers = new Map<number, HeldPointer>()
  /** The plot the first pointer went down on: it keeps the gesture until the last one is up. */
  protected target: GestureTarget | null = null
  protected axes: GestureAxes = 'both'

  constructor({ element, findTarget }: ViewGesturesOptions) {
    this.element = element
    this.findTarget = findTarget
    element.addEventListener('pointerdown', this.onPointerDown)
    element.addEventListener('pointermove', this.onPointerMove)
    element.addEventListener('pointerup', this.onPointerEnd)
    element.addEventListener('pointercancel', this.onPointerEnd)
    element.addEventListener('lostpointercapture', this.onPointerEnd)
    element.addEventListener('wheel', this.onWheel, { passive: false })
    element.addEventListener('dblclick', this.onDoubleClick)
  }

  dispose(): void {
    const { element } = this

    element.removeEventListener('pointerdown', this.onPointerDown)
    element.removeEventListener('pointermove', this.onPointerMove)
    element.removeEventListener('pointerup', this.onPointerEnd)
    element.removeEventListener('pointercancel', this.onPointerEnd)
    element.removeEventListener('lostpointercapture', this.onPointerEnd)
    element.removeEventListener('wheel', this.onWheel)
    element.removeEventListener('dblclick', this.onDoubleClick)
    this.pointers.clear()
    this.target = null
  }

  protected readonly onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return

    const x = event.offsetX
    const y = event.offsetY

    if (this.pointers.size === 0) {
      this.target = this.findTarget(x, y, event)
      if (this.target === null) return

      this.axes = axesUnder(this.target, x, y)
    }

    if (this.target === null || this.pointers.size === 2) return

    this.element.setPointerCapture?.(event.pointerId)
    this.pointers.set(event.pointerId, { x, y })
  }

  protected readonly onPointerMove = (event: PointerEvent): void => {
    const pointer = this.pointers.get(event.pointerId)

    if (pointer === undefined || this.target === null) return

    const other = this.findOtherPointer(event.pointerId)
    const x = event.offsetX
    const y = event.offsetY

    if (other === null) this.pan(this.target, x - pointer.x, y - pointer.y)
    else {
      const before = Math.max(1, Math.sqrt((pointer.x - other.x) ** 2 + (pointer.y - other.y) ** 2))
      const after = Math.max(1, Math.sqrt((x - other.x) ** 2 + (y - other.y) ** 2))

      // Half the pointer's move: the other end of the pinch stays
      this.pan(this.target, (x - pointer.x) / 2, (y - pointer.y) / 2)
      this.zoom(this.target, after / before, { x: (x + other.x) / 2, y: (y + other.y) / 2, axes: this.axes })
    }

    pointer.x = x
    pointer.y = y
  }

  protected readonly onPointerEnd = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId)
    if (this.pointers.size === 0) this.target = null
  }

  protected readonly onWheel = (event: WheelEvent): void => {
    const x = event.offsetX
    const y = event.offsetY
    const target = this.findTarget(x, y, event)

    if (target === null || target.gestures.zoom === 'none') return

    if (target.gestures.wheel === 'with-control' && !event.ctrlKey && !event.metaKey) return

    event.preventDefault()
    // Browsers turn a wheel with Shift held into a sideways one
    const delta = (event.deltaY === 0 && event.shiftKey ? event.deltaX : event.deltaY) * (event.deltaMode === 0 ? 1 : PIXELS_PER_LINE)
    const rate = event.ctrlKey ? ZOOM_PER_PINCH_PIXEL : ZOOM_PER_WHEEL_PIXEL

    this.zoom(target, Math.exp(-delta * rate), { x, y, axes: axesOfWheel(target, x, y, event) })
  }

  protected readonly onDoubleClick = (event: MouseEvent): void => {
    const target = this.findTarget(event.offsetX, event.offsetY, event)

    if (target === null || target.gestures.reset === 'none') return

    const axes = axesUnder(target, event.offsetX, event.offsetY)

    if (moves(axes, 'x')) target.x.reset()

    if (moves(axes, 'y')) target.y.reset()
  }

  protected findOtherPointer(pointerId: number): HeldPointer | null {
    for (const [id, pointer] of this.pointers) if (id !== pointerId) return pointer

    return null
  }

  protected pan(target: GestureTarget, xPixels: number, yPixels: number): void {
    const { pan } = target.gestures

    if (xPixels !== 0 && moves(pan, 'x') && moves(this.axes, 'x')) target.x.panBy(-xPixels / (target.right - target.left))

    if (yPixels !== 0 && moves(pan, 'y') && moves(this.axes, 'y')) target.y.panBy(yPixels / (target.bottom - target.top))
  }

  protected zoom(target: GestureTarget, factor: number, around: { x: number; y: number; axes: GestureAxes }): void {
    const { anchor, gestures, left, right, top, bottom } = target
    const across = anchor === 'start' ? 0 : (around.x - left) / (right - left)
    const up = anchor === 'start' ? 0 : (bottom - around.y) / (bottom - top)

    if (moves(gestures.zoom, 'x') && moves(around.axes, 'x')) target.x.zoomBy(factor, across)

    if (moves(gestures.zoom, 'y') && moves(around.axes, 'y')) target.y.zoomBy(factor, up)
  }
}
