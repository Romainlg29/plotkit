import { InteractionController, type InteractionTarget, readTouchAction } from '@plotkit/core'

import type { Plot } from './Plot.js'
import { isReadable, PlotReader } from './PlotReader.js'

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

/**
 * Turns the pointer over a canvas, and the keys pressed there, into its plots' cursors, events and interactions.
 *
 * @internal
 */
export class PlotPointer {
  protected readonly plots: PlacedPlots
  protected readonly controller: InteractionController
  protected readonly reader: PlotReader
  /** The plot whose listener captured the pointer, until it is released. */
  protected captured: { plot: Plot; left: number; top: number } | null = null
  protected pressed: { plot: Plot; x: number; y: number } | null = null
  protected hovered: Plot | null = null
  protected isPressed = false
  protected last: { x: number; y: number } | null = null

  constructor(plots: PlacedPlots) {
    const { element } = plots

    this.plots = plots
    this.reader = new PlotReader(plots, plot => {
      this.giveUpCursor(plot)
    })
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
    this.reader.dispose()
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
    this.reader.forget(plot)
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

    this.reader.adaptElement()
  }

  protected readTarget({ plot, left, top }: { plot: Plot; left: number; top: number }): InteractionTarget {
    return { area: plot.createInteractionArea(left, top, this.reader), interactions: plot.interactions }
  }

  /** Leaves the cursor to the keys until the pointer moves again. */
  protected giveUpCursor(plot: Plot): void {
    this.last = null
    if (this.hovered !== plot) this.leavePlot()

    this.hovered = null
  }

  protected readonly findTarget = (x: number, y: number): InteractionTarget | null => {
    const placed = this.captured === null ? this.plots.findPlot(x, y) : null

    return placed === null ? null : this.readTarget(placed)
  }

  protected readonly findFocused = (): InteractionTarget | null => {
    const placed = this.plots.listPlots().filter(({ plot }) => hasKeys(plot))
    // Keys that zoom then zoom the plot being read
    const focused = placed.find(({ plot }) => plot === this.reader.plot) ?? placed.find(({ plot }) => isReadable(plot)) ?? placed[0]

    return focused === undefined ? null : this.readTarget(focused)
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
    this.track(event)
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
    this.isPressed = event.buttons > 0
    this.point(event.offsetX, event.offsetY)
  }

  protected point(x: number, y: number): void {
    const placed = this.captured ?? this.plots.findPlot(x, y)

    if (placed?.plot !== this.hovered) this.leavePlot()

    if (placed === null) return

    const { plot, left, top } = placed

    this.hovered = plot
    plot.pointAt(x - left, y - top, this.isPressed)
  }

  protected leavePlot(): void {
    this.hovered?.cursor.leave()
    this.hovered = null
  }

  protected dispatch(type: PointerEventName, placed: { plot: Plot; left: number; top: number }, nativeEvent: PointerEvent): void {
    const { plot, left, top } = placed

    // Looking for what is under the pointer takes a 3D plot some work
    if (!plot.listensTo(type)) return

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
