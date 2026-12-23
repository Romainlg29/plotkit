import type { Interaction, InteractionOptions } from '@plotkit/core'
import type { Ref } from 'react'

import { usePlotPart } from './usePlotPart.js'

/** The component of an interaction, whose props are its options. It renders no HTML. */
export interface InteractionComponent<Options, Instance> {
  (props: Options & { ref?: Ref<Instance> }): null
  displayName?: string
}

/**
 * Turns an interaction into a component whose props are its options, as every one here is. Use it for your own.
 *
 * @example
 * ```tsx
 * import { Interaction, type InteractionPoint } from '@plotkit/core'
 * import { createInteractionComponent } from '@plotkit/react'
 * class PageWheelInteraction extends Interaction {
 *   override wheel(event: WheelEvent, { area }: InteractionPoint): boolean {
 *     area.x.panBy(Math.sign(event.deltaY) / 2)
 *     return true
 *   }
 * }
 * export const PageWheel = createInteractionComponent('PageWheel', options => new PageWheelInteraction(options))
 * const inAPlot = <PageWheel keys="p" />
 * ```
 */
export const createInteractionComponent = <
  Options extends object = InteractionOptions,
  Instance extends Interaction & { setOptions(options: Partial<Options>): void } = Interaction,
>(
  name: string,
  create: (options: Options) => Instance,
): InteractionComponent<Options, Instance> => {
  const InteractionOf: InteractionComponent<Options, Instance> = ({ ref, ...options }) => {
    usePlotPart(create, options as unknown as Options, ref)

    return null
  }

  InteractionOf.displayName = name

  return InteractionOf
}
