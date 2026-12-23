import { ViewGestures, type GestureTarget } from '@plotkit/core'

import type { Plot } from './Plot.js'

type PointerEventName = 'plotpointerdown' | 'plotpointermove' | 'plotpointerup' | 'plotclick'

/** The plots of a canvas and where each stands, in CSS pixels from its top left. */
export interface PlacedPlots {
  readonly element: HTMLElement
  findPlot(x: number, y: number): { plot: Plot; left: number; top: number } | null
}

/** A press that moves further is a drag, not a click. */
const CLICK_PIXELS = 4

/**
 * Turns the pointer over a canvas into its plots' cursors, events and gestures.
 *
 * @internal
 */
export class PlotPointer {
  protected readonly plots: PlacedPlots
  protected readonly gestures: ViewGestures
  /** The plot whose listener captured the pointer, until it is released. */
  protected captured: { plot: Plot; left: number; top: number } | null = null
  protected pressed: { plot: Plot; x: number; y: number } | null = null
  protected hovered: Plot | null = null
  protected last: { x: number; y: number } | null = null

  constructor(plots: PlacedPlots) {
    const { element } = plots

    this.plots = plots
    element.addEventListener('pointerdown', this.onDown)
    element.addEventListener('pointermove', this.onMove)
    element.addEventListener('pointerup', this.onUp)
    element.addEventListener('pointercancel', this.onCancel)
    element.addEventListener('pointerleave', this.onLeave)
    // After this class' own listeners: a press captured by a plot must not pan it
    this.gestures = new ViewGestures({ element, findTarget: this.findTarget })
  }

  dispose(): void {
    const { element } = this.plots

    this.gestures.dispose()
    element.removeEventListener('pointerdown', this.onDown)
    element.removeEventListener('pointermove', this.onMove)
    element.removeEventListener('pointerup', this.onUp)
    element.removeEventListener('pointercancel', this.onCancel)
    element.removeEventListener('pointerleave', this.onLeave)
    this.leavePlot()
  }

  /** Points the cursor at what is under a still pointer now: a zoom moves the values, not the pointer. */
  refresh(): void {
    if (this.last !== null) this.point(this.last.x, this.last.y)
  }

  /** Forgets a plot that was taken off the canvas. */
  forget(plot: Plot): void {
    if (this.hovered === plot) this.leavePlot()

    if (this.captured?.plot === plot) this.captured = null

    if (this.pressed?.plot === plot) this.pressed = null
  }

  protected readonly findTarget = (x: number, y: number): GestureTarget | null => {
    const placed = this.captured === null ? this.plots.findPlot(x, y) : null

    if (placed === null || placed.plot.gestures === 'none') return null

    const { plot, left, top } = placed
    const { layout } = plot
    const gestures = plot.gestures as Exclude<Plot['gestures'], 'none'>
    const area = { x: plot.x, y: plot.y, left: left + layout.left, top: top + layout.top, right: left + layout.right, bottom: top + layout.bottom }

    if (layout.polar === null) return { ...area, gestures }

    // Dragging a circle has no straight meaning; zooming brings its rim closer to the centre
    return { ...area, gestures: { ...gestures, pan: 'none', zoom: gestures.zoom === 'none' || gestures.zoom === 'x' ? 'none' : 'y' }, anchor: 'start' }
  }

  protected readonly onDown = (event: PointerEvent): void => {
    const placed = this.plots.findPlot(event.offsetX, event.offsetY)

    this.track(event)
    if (placed === null || !event.isPrimary) return

    this.pressed = { plot: placed.plot, x: event.offsetX, y: event.offsetY }
    this.dispatch('plotpointerdown', placed, event)
  }

  protected readonly onMove = (event: PointerEvent): void => {
    this.track(event)
    const placed = this.captured ?? this.plots.findPlot(event.offsetX, event.offsetY)

    if (placed !== null) this.dispatch('plotpointermove', placed, event)
  }

  protected readonly onUp = (event: PointerEvent): void => {
    const placed = this.captured ?? this.plots.findPlot(event.offsetX, event.offsetY)
    const { pressed } = this

    this.captured = null
    this.pressed = null
    if (placed === null) return

    this.dispatch('plotpointerup', placed, event)
    if (pressed?.plot !== placed.plot) return

    const distance = Math.max(Math.abs(event.offsetX - pressed.x), Math.abs(event.offsetY - pressed.y))

    if (distance <= CLICK_PIXELS) this.dispatch('plotclick', placed, event)
  }

  protected readonly onCancel = (): void => {
    this.captured = null
    this.pressed = null
  }

  protected readonly onLeave = (): void => {
    this.last = null
    this.leavePlot()
  }

  protected track(event: PointerEvent): void {
    this.last = { x: event.offsetX, y: event.offsetY }
    this.point(event.offsetX, event.offsetY)
  }

  protected point(x: number, y: number): void {
    const placed = this.captured ?? this.plots.findPlot(x, y)

    if (placed?.plot !== this.hovered) this.leavePlot()

    if (placed === null) return

    const { plot, left, top } = placed
    const point = plot.fromPixels(x - left, y - top)

    this.hovered = plot
    if (point.isInside) plot.cursor.moveTo(point.x, point.y, plot)
    else plot.cursor.leave()
  }

  protected leavePlot(): void {
    this.hovered?.cursor.leave()
    this.hovered = null
  }

  protected dispatch(type: PointerEventName, placed: { plot: Plot; left: number; top: number }, nativeEvent: PointerEvent): void {
    const { plot, left, top } = placed
    const xPixels = nativeEvent.offsetX - left
    const yPixels = nativeEvent.offsetY - top

    plot.dispatchEvent({
      type,
      plot,
      ...plot.fromPixels(xPixels, yPixels),
      xPixels,
      yPixels,
      nativeEvent,
      capture: () => {
        if (type !== 'plotpointerdown') return

        this.captured = placed
        this.plots.element.setPointerCapture?.(nativeEvent.pointerId)
      },
    })
  }
}
