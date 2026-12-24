import { vi } from 'vitest'

/** Frames of a page that come when a test shows them. */
export const stubFrames = (): { show(milliseconds: number): void; restore(): void; readonly pending: number } => {
  const requests = new Map<number, FrameRequestCallback>()
  let count = 0
  const show = (milliseconds: number): void => {
    const callbacks = [...requests.values()]

    requests.clear()
    for (const callback of callbacks) callback(milliseconds)
  }

  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    count++
    requests.set(count, callback)

    return count
  })
  vi.stubGlobal('cancelAnimationFrame', (request: number) => requests.delete(request))

  return {
    show,
    restore: () => {
      // Ends what still runs, for the next test
      for (let frame = 0; frame < 3; frame++) show(1e9 * (frame + 1))

      vi.unstubAllGlobals()
    },
    get pending() {
      return requests.size
    },
  }
}
