import { type FrameAnimation, startAnimation, stopAnimation } from './frameScheduler.js'

/** How a transition speeds up and slows down: a name, or a function from 0, its start, to 1, its end, that gives 0 and 1 there. */
export type Easing = 'ease-in-out' | 'ease-out' | 'linear' | ((progress: number) => number)

/** How long a transition takes, and how. */
export interface TransitionOptions {
  /** Default: 0.4. */
  seconds?: number
  /** Default: `'ease-in-out'`. */
  easing?: Easing
}

const DEFAULT_SECONDS = 0.4

const easings = {
  'ease-in-out': (progress: number): number => (progress < 0.5 ? 4 * progress ** 3 : 1 - (2 - 2 * progress) ** 3 / 2),
  'ease-out': (progress: number): number => 1 - (1 - progress) ** 3,
  linear: (progress: number): number => progress,
} as const

const canAnimate = (): boolean =>
  typeof requestAnimationFrame === 'function' && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)

/**
 * Calls a function at each frame, with how far along it is, from 0 to 1. Its last call is always with 1. For a reader who asked their
 * system for less motion, that is the only one. Views and marks have a `transition` option: use this to move anything else.
 *
 * @example
 * ```ts
 * import { Transition } from '@plotkit/core'
 * import type { ScatterMark } from '@plotkit/three'
 * const grow = (mark: ScatterMark) => {
 *   const transition = new Transition(progress => mark.setOptions({ radius: 3 + 5 * progress }))
 *   transition.run({ seconds: 0.6, easing: 'ease-out' })
 *   return () => transition.stop()
 * }
 * ```
 */
export class Transition implements FrameAnimation {
  protected readonly step: (progress: number) => void
  protected ease: (progress: number) => number = easings.linear
  protected milliseconds = 0
  protected startedAt: number | null = null
  protected running = false

  constructor(step: (progress: number) => void) {
    this.step = step
  }

  get isRunning(): boolean {
    return this.running
  }

  /** Starts, or starts over. */
  run({ seconds = DEFAULT_SECONDS, easing = 'ease-in-out' }: TransitionOptions = {}): void {
    if (!(seconds >= 0)) throw new RangeError(`Transition: seconds must be 0 or more, not ${seconds}.`)

    this.stop()
    if (seconds === 0 || !canAnimate()) {
      this.step(1)

      return
    }

    this.ease = typeof easing === 'function' ? easing : easings[easing]
    this.milliseconds = seconds * 1000
    this.startedAt = null
    this.running = true
    startAnimation(this)
  }

  /** Stops where it is, without a last call. */
  stop(): void {
    if (!this.running) return

    this.running = false
    stopAnimation(this)
  }

  /** @internal */
  advance(milliseconds: number): void {
    this.startedAt ??= milliseconds
    const progress = (milliseconds - this.startedAt) / this.milliseconds

    if (progress < 1) {
      this.step(this.ease(Math.max(0, progress)))

      return
    }

    // Before the call, which may start another
    this.stop()
    this.step(1)
  }
}

/**
 * The options that a `transition` of `true`, `false` or its own options stands for: null for none.
 * @example
 *
 * @internal
 */
export const readTransition = <Options extends TransitionOptions>(transition: boolean | Options | undefined): Options | null => {
  if (transition === undefined || transition === false) return null

  return transition === true ? ({} as Options) : transition
}
