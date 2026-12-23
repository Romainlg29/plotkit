import type { Interaction } from '@plotkit/core'
import type { Object3D } from 'three'

import type { Mark } from './marks/Mark.js'
import type { Overlay } from './overlays/Overlay.js'

/** What a plot holds: marks and other three.js objects, interactions, and HTML that follows it. */
export type PlotPart = Object3D | Interaction | Overlay

/** @internal */
export const isMark = (object: object): object is Mark => (object as { isPlotMark?: boolean }).isPlotMark === true

/** @internal */
export const isOverlay = (object: object): object is Overlay => (object as { isPlotOverlay?: boolean }).isPlotOverlay === true

/** @internal */
export const isInteraction = (object: object): object is Interaction => (object as { isPlotInteraction?: boolean }).isPlotInteraction === true
