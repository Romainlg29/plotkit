import type { Interaction } from '@plotkit/core'

import type { Mark } from './marks/Mark.js'
import type { Overlay } from './overlays/Overlay.js'

/**
 * Whether something added to a plot is a mark.
 *
 * @internal
 */
export const isMark = (object: object): object is Mark => (object as { isPlotMark?: boolean }).isPlotMark === true

/**
 * Whether it is HTML that follows the plot.
 *
 * @internal
 */
export const isOverlay = (object: object): object is Overlay => (object as { isPlotOverlay?: boolean }).isPlotOverlay === true

/**
 * Whether it is an interaction.
 *
 * @internal
 */
export const isInteraction = (object: object): object is Interaction => (object as { isPlotInteraction?: boolean }).isPlotInteraction === true
