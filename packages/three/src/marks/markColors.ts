import { type ColorRamp, type Domain, type Scale, viridis } from '@plotkit/core'

import type { Subscribable } from './Mark.js'

/** How a legend shows a mark. */
export interface MarkSwatch {
  readonly shape: 'box' | 'line' | 'dot'
  /** A CSS colour, or a gradient. Default: the ink of the plot. */
  readonly color?: string | undefined
}

/** What the colours of a mark stand for. */
export interface MarkColorScale {
  readonly ramp: ColorRamp
  /** The values of the ramp's first and last colours. */
  readonly range: Domain
  /** How values spread along the ramp. Default: `linearScale`. */
  readonly scale?: Scale
  /** What changes when the range may have. */
  readonly source?: Subscribable
}

/**
 * A ramp as a swatch, from left to right.
 * @example
 *
 * @internal
 */
export const createRampSwatch = (ramp: ColorRamp): string => `linear-gradient(90deg, ${ramp.join(', ')})`

/** Options of a mark drawn in one colour, or else in those of a ramp. */
interface FillOrRamp {
  readonly fill?: string | undefined
  readonly ramp?: ColorRamp | undefined
}

/** @internal */
export const createFillSwatch = ({ fill, ramp = viridis }: FillOrRamp): MarkSwatch => ({ shape: 'box', color: fill ?? createRampSwatch(ramp) })

/** @internal */
export const createFillScale = ({ fill, ramp = viridis }: FillOrRamp, range: Domain, source: Subscribable): MarkColorScale | null =>
  fill === undefined ? { ramp, range, source } : null
