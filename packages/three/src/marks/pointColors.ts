import type { NumberList, SampleGroups } from '@plotkit/core'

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

/**
 * Writes the colours of some samples, by their numbers in the list, one after the other.
 *
 * @internal
 */
export const pickColors = (target: Uint8Array, colors: SampleColors, chosen: Uint32Array, readColor: ColorReader): void => {
  const isBytes = colors instanceof Uint8Array || colors instanceof Uint8ClampedArray

  for (let i = 0; i < chosen.length; i++) {
    const sample = chosen[i]!

    if (isBytes) for (let channel = 0; channel < 4; channel++) target[i * 4 + channel] = colors[sample * 4 + channel]!
    else {
      const color = readColor(colors[sample] ?? 'transparent')

      for (let channel = 0; channel < 4; channel++) target[i * 4 + channel] = Math.round(color[channel]! * 255)
    }
  }
}

/** What is left of the opacity of a sample that is not selected. @internal */
export const UNSELECTED_OPACITY = 0.15

/** The samples whose colours were written, and where. */
interface FadedSamples {
  /** By their numbers in the series. */
  readonly selected: NumberList
  readonly first: number
  readonly count: number
  /** Where the colour of a sample is, by its number. */
  readSlot(index: number): number
}

/**
 * Fades the colours just written of every sample that is not selected.
 *
 * @internal
 */
export const fadeOthers = (target: Uint8Array, { selected, first, count, readSlot }: FadedSamples): void => {
  const isSelected = markSelected(selected, first, count)

  for (let i = 0; i < count; i++) {
    if (isSelected[i] === 1) continue

    const alpha = readSlot(first + i) * 4 + 3

    target[alpha] = target[alpha]! * UNSELECTED_OPACITY
  }
}

/**
 * A 1 for each sample that is selected, counted from the first.
 *
 * @internal
 */
const markSelected = (selected: NumberList, first: number, count: number): Uint8Array => {
  const isSelected = new Uint8Array(count)

  // One that a stream forgot falls outside, which an array of bytes ignores
  for (let i = 0; i < selected.length; i++) isSelected[selected[i]! - first] = 1

  return isSelected
}

/**
 * The same as `fadeOthers` for bars, which stand for one sample each or for several.
 *
 * @internal
 */
export const fadeOtherGroups = (target: Uint8Array, groups: SampleGroups, { selected, first, count }: Omit<FadedSamples, 'readSlot'>): void => {
  const isSelected = markSelected(selected, first, count)

  for (let group = 0; group < groups.count; group++) {
    groups.select(group)
    if (isSelected.subarray(groups.first - first, groups.last - first + 1).includes(1)) continue

    target[group * 4 + 3] = target[group * 4 + 3]! * UNSELECTED_OPACITY
  }
}
