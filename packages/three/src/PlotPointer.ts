import { InteractionArea, InteractionController, type InteractionTarget, readTouchAction } from '@plotkit/core'

import type { Plot } from './Plot.js'

type PointerEventName = 'plotpointerdown' | 'plotpointermove' | 'plotpointerup' | 'plotclick'

/** The plots of a canvas and where each stands, in CSS pixels from its top left. */
export interface PlacedPlots {
  readonly element: HTMLElement
  /** Every plot, the last added first. */
  listPlots(): { plot: Plot; left: number; top: number }[]
  findPlot(x: number, y: number): { plot: Plot; left: number; top: number } | null
}

/** A press that moves further is a drag, not a click. */
const CLICK_PIXELS = 4

const hasKeys = (plot: Plot): boolean => plot.interactions.some(interaction => interaction.keyDown !== undefined)

const readTarget = ({ plot, left, top }: { plot: Plot; left: number; top: number }): InteractionTarget => {
  const { layout, x, y, interactions, showSelection } = plot
  const edges = { left: left + layout.left, top: top + layout.top, right: left + layout.right, bottom: top + layout.bottom }

  return { area: new InteractionArea({ x, y, ...edges, polar: layout.polar !== null, showSelection }), interactions }
}

/**
 * Turns the pointer over a canvas, and the keys pressed there, into its plots' cursors, events and interactions.
 *
 * @internal
 */
export class PlotPointer {
  protected readonly plots: PlacedPlots
  protected readonly controller: InteractionController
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
    this.controller = new InteractionController({ element, findTarget: this.findTarget, findFocused: this.findFocused })
  }

  dispose(): void {
    const { element } = this.plots

    this.controller.dispose()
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

  /** Leaves the page the touches and the focus that no plot has a use for. */
  adaptElement(): void {
    const { element } = this.plots
    const plots = this.plots.listPlots().map(({ plot }) => plot)
    // A press that the page may capture is a drag of its own
    const touchAction = plots.some(plot => plot.hasPressListener) ? 'none' : readTouchAction(plots.flatMap(plot => plot.interactions))

    if (element.style.touchAction !== touchAction) element.style.touchAction = touchAction

    const takesFocus = plots.some(plot => hasKeys(plot))

    if (takesFocus !== element.hasAttribute('tabindex')) element.toggleAttribute('tabindex', takesFocus)

    if (takesFocus && element.tabIndex !== 0) element.tabIndex = 0
  }

  protected readonly findTarget = (x: number, y: number): InteractionTarget | null => {
    const placed = this.captured === null ? this.plots.findPlot(x, y) : null

    return placed === null ? null : readTarget(placed)
  }

  protected readonly findFocused = (): InteractionTarget | null => {
    const placed = this.plots.listPlots().find(({ plot }) => hasKeys(plot))

    return placed === undefined ? null : readTarget(placed)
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
