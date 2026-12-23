import { type MouseEvent, useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  globalThis.addEventListener('popstate', listener)

  return () => {
    listeners.delete(listener)
    globalThis.removeEventListener('popstate', listener)
  }
}

const readSearch = (): string => location.search

/** The name of the example in the address; null for the gallery. */
export const useExampleName = (): string | null => new URLSearchParams(useSyncExternalStore(subscribe, readSearch)).get('example')

export const linkTo = (name: string | null): string => (name === null ? location.pathname : `?example=${name}`)

/** Follows a link of the playground without loading the page again. */
export const followLink = (event: MouseEvent<HTMLAnchorElement>): void => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return

  event.preventDefault()
  history.pushState(null, '', event.currentTarget.href)
  scrollTo(0, 0)
  for (const listener of listeners) listener()
}
