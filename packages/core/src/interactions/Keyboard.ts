/** Something that keys act on: one plot canvas. */
export interface KeyListener {
  /** Whether the pointer is over it, or it has the focus. */
  isPointedAt(): boolean
  isFocused(): boolean
  /** Returns whether the key did something, and so should do nothing else. */
  onKeyDown(event: KeyboardEvent): boolean
}

/** Where keys write or choose something. A checkbox or a button leaves them to the charts. */
const FIELDS = 'input:not([type="checkbox"], [type="button"], [type="submit"], [type="reset"]), textarea, select'

const isTyping = ({ target }: KeyboardEvent): boolean => target instanceof HTMLElement && (target.isContentEditable || target.matches(FIELDS))

/**
 * The page's keyboard: which keys are down, and which canvas a key is for. One serves every canvas, and it listens only
 * while there is one.
 *
 * @internal
 */
class Keyboard {
  /** What each key held types, by its place on the keyboard. */
  readonly held = new Map<string, string>()
  protected readonly listeners = new Set<KeyListener>()

  add(listener: KeyListener): void {
    if (this.listeners.size === 0) {
      globalThis.addEventListener('keydown', this.onKeyDown)
      globalThis.addEventListener('keyup', this.onKeyUp)
      globalThis.addEventListener('blur', this.onBlur)
    }

    this.listeners.add(listener)
  }

  remove(listener: KeyListener): void {
    this.listeners.delete(listener)
    if (this.listeners.size > 0) return

    globalThis.removeEventListener('keydown', this.onKeyDown)
    globalThis.removeEventListener('keyup', this.onKeyUp)
    globalThis.removeEventListener('blur', this.onBlur)
    this.held.clear()
  }

  protected readonly onKeyDown = (event: KeyboardEvent): void => {
    if (isTyping(event)) return

    this.held.set(event.code, event.key)
    if (event.defaultPrevented) return

    // The chart under the pointer comes first, then the one with the focus
    const listeners = [...this.listeners]
    const pointed = listeners.find(candidate => candidate.isPointedAt())
    const focused = listeners.find(candidate => candidate.isFocused())

    if (pointed?.onKeyDown(event) === true || (focused !== pointed && focused?.onKeyDown(event) === true)) event.preventDefault()
  }

  protected readonly onKeyUp = (event: KeyboardEvent): void => {
    this.held.delete(event.code)
    // macOS sends no keyup for the keys released while Command is down
    if (event.key === 'Meta') this.held.clear()
  }

  protected readonly onBlur = (): void => this.held.clear()
}

/** @internal */
export const keyboard = /* @__PURE__ */ new Keyboard()
