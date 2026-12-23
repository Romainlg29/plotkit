import { type FrameAnimation, startAnimation, stopAnimation } from './frameScheduler.js'

/**
 * What to do at each frame of a canvas: `seconds` counts from the callback's first frame, and `deltaSeconds` from the frame before.
 * Neither counts the time the canvas was off screen or its tab hidden.
 */
export type FrameCallback = (seconds: number, deltaSeconds: number) => void

interface FrameEntry {
  readonly callback: FrameCallback
  seconds: number
  hasStarted: boolean
}

/** After a hidden tab or a long task, an animation goes on from where it was instead of catching up. */
const LONGEST_DELTA_SECONDS = 0.1

/**
 * The frame callbacks of a canvas, called while it can draw. @internal
 * @example
 *
 * @internal
 */
export class FrameLoop implements FrameAnimation {
  protected readonly entries = new Set<FrameEntry>()
  protected canDraw = false
  protected previousMilliseconds: number | null = null

  /** Calls `callback` at each frame, until the function it returns is called. */
  add(callback: FrameCallback): () => void {
    const entry: FrameEntry = { callback, seconds: 0, hasStarted: false }

    this.entries.add(entry)
    this.update()

    return () => {
      this.entries.delete(entry)
      this.update()
    }
  }

  /** Whether the canvas has a renderer and is on screen: nothing is called while it is not. */
  setCanDraw(canDraw: boolean): void {
    this.canDraw = canDraw
    this.update()
  }

  /** @hot */
  advance(milliseconds: number): void {
    const delta = this.previousMilliseconds === null ? 0 : Math.min(LONGEST_DELTA_SECONDS, Math.max(0, milliseconds - this.previousMilliseconds) / 1000)

    this.previousMilliseconds = milliseconds
    for (const entry of this.entries) {
      const entryDelta = entry.hasStarted ? delta : 0

      entry.hasStarted = true
      entry.seconds += entryDelta
      try {
        entry.callback(entry.seconds, entryDelta)
      } catch (error) {
        // The other charts of the page still draw
        reportError(error)
      }
    }
  }

  protected update(): void {
    if (this.canDraw && this.entries.size > 0) {
      startAnimation(this)

      return
    }

    stopAnimation(this)
    this.previousMilliseconds = null
  }
}
