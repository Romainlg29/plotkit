import type { Mark, MarkOptions } from '@plotkit/three'
import type { Ref } from 'react'

import { usePlotPart } from './usePlotPart.js'

/** The props of a mark's component: the mark's own options, and a `ref` to the mark. */
export type MarkProps<Options, Instance> = Options & { ref?: Ref<Instance> }

/** The component of a mark. It renders no HTML. */
export interface MarkComponent<Options, Instance> {
  (props: MarkProps<Options, Instance>): null
  displayName?: string
}

/**
 * Turns a mark into a component whose props are its options, as every mark here is. Use it for marks of your own.
 *
 * @example
 * ```tsx
 * import { createMarkComponent } from '@plotkit/react'
 * import { LineMark, type LineMarkOptions } from '@plotkit/three'
 * class ThickLineMark extends LineMark {}
 * export const ThickLine = createMarkComponent('ThickLine', (options: LineMarkOptions) => new ThickLineMark({ width: 6, ...options }))
 * ```
 */
export const createMarkComponent = <Options extends MarkOptions, Instance extends Mark<Options>>(
  name: string,
  create: (options: Options) => Instance,
): MarkComponent<Options, Instance> => {
  const MarkOf: MarkComponent<Options, Instance> = ({ ref, ...options }) => {
    // Without `ref`, what is left of the props is the options
    usePlotPart(create, options as unknown as Options, ref)

    return null
  }

  MarkOf.displayName = name

  return MarkOf
}
