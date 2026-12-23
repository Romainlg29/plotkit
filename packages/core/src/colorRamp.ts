import { parseColor } from './color.js'
import { type Domain, linearScale, type Scale } from './scale.js'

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
 * Eight colours that are easy to tell apart, on light and dark pages, for things without an order. Marks of many parts use them by default.
 *
 * @example
 * ```ts
 * import { categoryColors } from '@plotkit/core'
 * import { PieMark } from '@plotkit/three'
 * const pie = new PieMark({ data: [45, 30, 25], fills: categoryColors.slice(0, 3) })
 * ```
 */
export const categoryColors: readonly string[] = ['#257de0', '#f47230', '#00a884', '#8b5cf6', '#d99a1c', '#e0457b', '#1799b5', '#7a9a24']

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

/** The options of `createColorScale`. */
export interface ColorScaleOptions {
  /** The values of the first colour and of the last. Values outside take the nearest one. */
  readonly domain: Domain
  /** Default: `viridis`. */
  readonly ramp?: ColorRamp
  /** Default: linear. `logarithmicScale` tells small values apart from smaller ones. */
  readonly scale?: Scale
  /** The colour of values that are missing. Default: a see-through grey. */
  readonly missing?: string
}

const STEPS = 256

const writeByte = (byte: number): string => byte.toString(16).padStart(2, '0')

/**
 * Colours for values, as CSS colours: for the `fills` of bars, points or the countries of a map. A heatmap needs none, it has its own.
 *
 * @example
 * ```ts
 * import { createColorScale, inferno } from '@plotkit/core'
 * import { ScatterMark } from '@plotkit/three'
 * const heats = [12, 30, 21]
 * const readColor = createColorScale({ domain: [10, 30], ramp: inferno })
 * const points = new ScatterMark({ data: heats, fills: heats.map(readColor) })
 * ```
 */
export const createColorScale = ({
  domain,
  ramp = viridis,
  scale = linearScale,
  missing = '#80808040',
}: ColorScaleOptions): ((value: number | undefined) => string) => {
  const table = createRampTable(ramp, STEPS)
  const colors = Array.from({ length: STEPS }, (_empty, i) => `#${Array.from(table.subarray(i * 4, i * 4 + 4), writeByte).join('')}`)
  const [first, last] = [scale.forward(domain[0]), scale.forward(domain[1])]

  if (!(Math.abs(last - first) > 0)) throw new Error(`createColorScale: the domain must go from one value to another, not from ${domain[0]} to ${domain[1]}.`)

  return value => {
    const fraction = value === undefined ? Number.NaN : (scale.forward(value) - first) / (last - first)

    return Number.isNaN(fraction) ? missing : colors[Math.round(Math.min(1, Math.max(0, fraction)) * (STEPS - 1))]!
  }
}
