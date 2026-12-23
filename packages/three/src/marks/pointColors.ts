import type { ColorReader } from '../PlotFrame.js'

/** A colour per sample: CSS colours, or red, green, blue and alpha from 0 to 255 one after the other. */
export type SampleColors = readonly string[] | Uint8Array | Uint8ClampedArray

/**
 * Writes the colours of `count` samples, white where there are none for the mark's own colour to show. The first goes to
 * slot `first`, and past the last slot the rest starts over: that is how a stream is stored.
 *
 * @internal
 */
export const writeColors = (
  target: Uint8Array,
  colors: SampleColors | undefined,
  { count, first }: { count: number; first: number },
  readColor: ColorReader,
): void => {
  if (colors === undefined) {
    target.fill(255, 0, count * 4)

    return
  }

  if (colors instanceof Uint8Array || colors instanceof Uint8ClampedArray) {
    if (colors.length < count * 4) throw new Error(`Colours as bytes need four per sample: ${count * 4} for ${count} samples, not ${colors.length}.`)

    const untilEnd = (count - first) * 4

    target.set(colors.subarray(0, untilEnd), first * 4)
    target.set(colors.subarray(untilEnd, count * 4))

    return
  }

  if (colors.length < count) throw new Error(`Give a colour per sample: ${count}, not ${colors.length}.`)

  for (let i = 0; i < count; i++) {
    const [red, green, blue, alpha] = readColor(colors[i]!)

    const offset = ((first + i) % count) * 4

    target[offset] = red * 255
    target[offset + 1] = green * 255
    target[offset + 2] = blue * 255
    target[offset + 3] = alpha * 255
  }
}
