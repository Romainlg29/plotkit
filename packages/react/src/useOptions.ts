import { useLayoutEffect, useRef } from 'react'

import { findChangedOptions } from './changedOptions.js'

/**
 * Passes a component's props on to the instance made from them, when they changed.
 * @example
 *
 * @internal
 */
export const useOptions = <Options extends object>(instance: { setOptions(options: Partial<Options>): void }, options: Options): void => {
  const applied = useRef(options)

  useLayoutEffect(() => {
    const changes = findChangedOptions(applied.current, options)

    applied.current = options
    if (changes !== null) instance.setOptions(changes)
  })
}
