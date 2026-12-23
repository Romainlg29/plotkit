import type { ColorReader } from '../PlotFrame.js'

/** A colour per sample: CSS colours, or red, green, blue and alpha from 0 to 255 one after the other. */
export type SampleColors = readonly string[] | Uint8Array | Uint8ClampedArray

/**
 * Writes the colours of `count` samples, white where there are none for the mark's own colour to show. @internal
 * @example
 *
 * @internal
 */
export const writeColors = (target: Uint8Array, colors: SampleColors | undefined, count: number, readColor: ColorReader): void => {
  if (colors === undefined) {
    target.fill(255, 0, count * 4)

    return
  }

  if (colors instanceof Uint8Array || colors instanceof Uint8ClampedArray) {
    if (colors.length < count * 4) throw new Error(`Colours as bytes need four per sample: ${count * 4} for ${count} samples, not ${colors.length}.`)

    target.set(colors.subarray(0, count * 4))

    return
  }

  if (colors.length < count) throw new Error(`Give a colour per sample: ${count}, not ${colors.length}.`)

  for (let i = 0; i < count; i++) {
    const [red, green, blue, alpha] = readColor(colors[i]!)

    target[i * 4] = red * 255
    target[i * 4 + 1] = green * 255
    target[i * 4 + 2] = blue * 255
    target[i * 4 + 3] = alpha * 255
  }
}
