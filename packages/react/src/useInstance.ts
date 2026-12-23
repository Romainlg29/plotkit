import { useLayoutEffect, useReducer, useRef, type DependencyList } from 'react'

interface InstanceSlot<Instance> {
  instance: Instance
  dependencies: DependencyList
  dispose: (instance: Instance) => void
  /** Set by the effect's cleanup, cleared when React sets the effect up again (StrictMode's simulated remount). */
  disposeRequested: boolean
  disposed: boolean
}

const sameDependencies = (left: DependencyList, right: DependencyList): boolean =>
  left.length === right.length && left.every((value, index) => Object.is(value, right[index]))

const disposeIfPossible = (instance: unknown): void => {
  const disposable = instance as { dispose?: () => void } | null

  if (typeof disposable?.dispose === 'function') disposable.dispose()
}

/**
 * Makes a vanilla instance once per mount, available from the first render, and disposes it when the component unmounts
 * or `dependencies` change (then a new one is made). Safe under StrictMode: a real unmount disposes it exactly once, in a
 * microtask after the commit, so children unmounted in the same commit still find it alive; a subtree shown again after
 * the disposal (`<Suspense>`, `<Activity>`) gets a new instance. `create` runs during render and must have no side effect
 * beyond building the object: connect it in an effect. `dispose` defaults to the instance's own `dispose()`.
 *
 * @example
 * ```tsx
 * import { LineMark } from '@plotkit/three'
 * import { useInstance, usePlot } from '@plotkit/react'
 * import { useLayoutEffect } from 'react'
 *
 * const Baseline = () => {
 *   const plot = usePlot()
 *   const mark = useInstance(() => new LineMark({ data: [1, 1] }), [])
 *   // Connect it in an effect, never in `create`
 *   useLayoutEffect(() => {
 *     plot.add(mark)
 *     return () => void plot.remove(mark)
 *   }, [plot, mark])
 *   return null
 * }
 * ```
 */
export const useInstance = <Instance>(
  create: () => Instance,
  dependencies: DependencyList,
  dispose: (instance: Instance) => void = disposeIfPossible,
): Instance => {
  const slotRef = useRef<InstanceSlot<Instance> | null>(null)
  const [, revive] = useReducer((count: number) => count + 1, 0)

  if (slotRef.current === null || !sameDependencies(slotRef.current.dependencies, dependencies)) {
    slotRef.current = { instance: create(), dependencies, dispose, disposeRequested: false, disposed: false }
  }

  const slot = slotRef.current

  useLayoutEffect(() => {
    if (slot.disposed) {
      // The subtree came back from being hidden after the instance was disposed: make a new one and render again.
      slotRef.current = null
      revive()

      return
    }

    slot.disposeRequested = false

    return () => {
      slot.disposeRequested = true
      queueMicrotask(() => {
        if (!slot.disposeRequested || slot.disposed) return

        slot.disposed = true
        slot.dispose(slot.instance)
      })
    }
  }, [slot])

  return slot.instance
}
