import { type FrameAnimation, startAnimation, stopAnimation } from './frameScheduler.js'

/**
 * What to do at each frame of a canvas: `seconds` counts from the callback's first call, and `deltaSeconds` from the call before.
 * Neither counts the time the canvas was off screen or its tab hidden.
 */
export type FrameCallback = (seconds: number, deltaSeconds: number) => void

/** The options of `PlotCanvas.onFrame`. */
export interface FrameOptions {
  /** The most calls a second, for data that changes slower than the screen. Default: every frame. */
  framesPerSecond?: number
}

interface FrameEntry {
  readonly callback: FrameCallback
  readonly intervalSeconds: number
  /** Time since the call before, and time that counts towards the next. */
  deltaSeconds: number
  dueSeconds: number
  seconds: number
  hasStarted: boolean
}

/** After a hidden tab or a long task, an animation goes on from where it was instead of catching up. */
const LONGEST_DELTA_SECONDS = 0.1
/** Frames come a little early or late: without it, 30 a second on a screen of 60 would at times wait for a third frame. */
const TOLERANCE_SECONDS = 0.001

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

  /** Calls `callback` at each frame, or less often, until the function it returns is called. */
  add(callback: FrameCallback, { framesPerSecond = Infinity }: FrameOptions = {}): () => void {
    if (!(framesPerSecond > 0)) throw new RangeError(`framesPerSecond must be above 0, not ${framesPerSecond}. To pause, stop the callback instead.`)

    const entry: FrameEntry = { callback, intervalSeconds: 1 / framesPerSecond, deltaSeconds: 0, dueSeconds: 0, seconds: 0, hasStarted: false }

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
      if (entry.hasStarted) {
        entry.deltaSeconds += delta
        entry.dueSeconds += delta
        if (entry.dueSeconds + TOLERANCE_SECONDS < entry.intervalSeconds) continue

        // What is left over keeps the rate right on a screen that is no multiple of it; a slow device does not catch up
        entry.dueSeconds = Math.max(0, entry.dueSeconds - entry.intervalSeconds)
        if (entry.dueSeconds >= entry.intervalSeconds) entry.dueSeconds = 0
      }

      entry.hasStarted = true
      this.call(entry)
    }
  }

  /** @hot */
  protected call(entry: FrameEntry): void {
    const { deltaSeconds } = entry

    entry.deltaSeconds = 0
    entry.seconds += deltaSeconds
    try {
      entry.callback(entry.seconds, deltaSeconds)
    } catch (error) {
      // The other charts of the page still draw
      reportError(error)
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
