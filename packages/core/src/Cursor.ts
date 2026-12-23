/**
 * The value a reader points at. A plot canvas sets it as the pointer moves; crosshairs and readouts follow it. Give one
 * cursor to several plots and pointing at one shows the same x on all of them.
 *
 * @example
 * ```ts
 * import { Cursor } from '@plotkit/core'
 * const cursor = new Cursor()
 * cursor.subscribe(() => console.log(cursor.active ? cursor.x : 'outside'))
 * cursor.moveTo(12, 0.5)
 * ```
 */
export class Cursor {
  /** Whether the pointer is over a plot's area. */
  active = false
  x = 0
  y = 0
  /** The height pointed at in a 3D plot; NaN in a flat one. */
  z = Number.NaN
  /** Grows with every change. */
  version = 0
  /** Which plot was pointed at last: only there does y mean something. */
  source: unknown = null
  protected readonly listeners = new Set<() => void>()

  /** Calls `listener` after every change. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** Whether anything listens: a 3D plot looks for what is under the pointer only then. */
  get isFollowed(): boolean {
    return this.listeners.size > 0
  }

  /** `version`, as a stable function for `useSyncExternalStore`. */
  getVersion = (): number => this.version

  moveTo(x: number, y: number, source: unknown = null, z = Number.NaN): void {
    if (this.active && x === this.x && y === this.y && Object.is(z, this.z) && source === this.source) return

    this.active = true
    this.x = x
    this.y = y
    this.z = z
    this.source = source
    this.changed()
  }

  /** Says that the pointer left. */
  leave(): void {
    if (!this.active) return

    this.active = false
    this.changed()
  }

  protected changed(): void {
    this.version++
    for (const listener of this.listeners) listener()
  }
}
