import { parseColor } from './color.js'

/** Colours at even steps from the lowest value to the highest, blended in between. At least two. */
export type ColorRamp = readonly string[]

/**
 * Dark violet to yellow, even in lightness and safe for colour-blind readers: a good default for a heatmap.
 *
 * @example
 * ```ts
 * import { createRampTable, viridis } from '@plotkit/core'
 * const table = createRampTable(viridis)
 * ```
 */
export const viridis: ColorRamp = ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725']

/**
 * Black to pale yellow through red: for intensities on a dark page.
 *
 * @example
 * ```ts
 * import { createRampTable, inferno } from '@plotkit/core'
 * const table = createRampTable(inferno)
 * ```
 */
export const inferno: ColorRamp = ['#000004', '#1b0c41', '#4a0c6b', '#781c6d', '#a52c60', '#cf4446', '#ed6925', '#fb9b06', '#f7d13d', '#fcffa4']

/**
 * Blue to red through near white: for values around a middle, such as anomalies.
 *
 * @example
 * ```ts
 * import { blueToRed, createRampTable } from '@plotkit/core'
 * const table = createRampTable(blueToRed)
 * ```
 */
export const blueToRed: ColorRamp = ['#2166ac', '#67a9cf', '#d1e5f0', '#f7f7f7', '#fddbc7', '#ef8a62', '#b2182b']

/**
 * A ramp as a table of `size` RGBA colours, four bytes each: what the GPU looks values up in.
 *
 * @example
 * ```ts
 * import { createRampTable } from '@plotkit/core'
 * const table = createRampTable(['#000000', '#ffffff'], 2) // 0, 0, 0, 255, 255, 255, 255, 255
 * ```
 */
export const createRampTable = (ramp: ColorRamp, size = 256): Uint8Array => {
  if (ramp.length < 2) throw new Error(`createRampTable: a ramp needs at least two colours, not ${ramp.length}.`)

  const colors = ramp.map(color => parseColor(color))
  const table = new Uint8Array(size * 4)

  for (let i = 0; i < size; i++) {
    const position = (i / Math.max(1, size - 1)) * (colors.length - 1)
    const index = Math.min(colors.length - 2, Math.floor(position))
    const mix = position - index

    for (let channel = 0; channel < 4; channel++) {
      table[i * 4 + channel] = Math.round(255 * (colors[index]![channel]! * (1 - mix) + colors[index + 1]![channel]! * mix))
    }
  }

  return table
}
