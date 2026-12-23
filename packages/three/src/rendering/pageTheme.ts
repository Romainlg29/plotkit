const listeners = new Set<() => void>()
let stop: (() => void) | null = null

const notify = (): void => {
  for (const listener of listeners) listener()
}

const watchPage = (): (() => void) => {
  const observer = new MutationObserver(notify)
  const scheme = globalThis.matchMedia?.('(prefers-color-scheme: dark)')
  const attributes = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-mode'] }

  observer.observe(document.documentElement, attributes)
  observer.observe(document.body, attributes)
  scheme?.addEventListener('change', notify)

  return () => {
    observer.disconnect()
    scheme?.removeEventListener('change', notify)
  }
}

/**
 * Calls `listener` when the page may have changed its colours: another scheme, or another class or theme on its root. @internal
 * @example
 *
 * @internal
 */
export const watchPageTheme = (listener: () => void): (() => void) => {
  listeners.add(listener)
  stop ??= watchPage()

  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return

    stop?.()
    stop = null
  }
}
