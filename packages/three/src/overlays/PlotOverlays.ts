import type { Plot } from '../Plot.js'
import type { PlotFrame, PlotMargin } from '../PlotFrame.js'
import type { Overlay, OverlayStage } from './Overlay.js'

/**
 * The HTML that follows one plot, and the canvas it stands over.
 *
 * @internal
 */
export class PlotOverlays {
  protected readonly plot: Plot
  protected readonly overlays = new Set<Overlay>()
  protected stage: OverlayStage | null = null

  constructor(plot: Plot) {
    this.plot = plot
  }

  add(overlay: Overlay): void {
    this.overlays.add(overlay)
    overlay.connect(this.plot, this.stage)
  }

  remove(overlay: Overlay): void {
    if (this.overlays.delete(overlay)) overlay.disconnect()
  }

  setStage(stage: OverlayStage | null): void {
    if (stage === this.stage) return

    this.stage = stage
    this.reconnect()
  }

  /** After the plot's cursor became another. */
  reconnect(): void {
    for (const overlay of this.overlays) overlay.connect(this.plot, this.stage)
  }

  measureOutside(frame: PlotFrame, margin: PlotMargin): void {
    for (const overlay of this.overlays) overlay.measureOutside(frame, margin)
  }

  /** Moves them with what the plot shows now. */
  follow(): void {
    for (const overlay of this.overlays) overlay.follow()
  }

  dispose(): void {
    for (const overlay of this.overlays) overlay.dispose()

    this.overlays.clear()
  }
}
