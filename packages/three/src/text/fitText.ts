import type { ColorChannels } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { readAtlas } from './GlyphAtlas.js'
import type { PlacedText, TextStyle } from './TextMesh.js'

/** Fewer letters than this before the ellipsis say nothing. */
const FEWEST_LETTERS = 3
const DARK_INK = '#111827'
const LIGHT_INK = '#ffffff'
/** Room between two labels, in pixels. */
const LABEL_GAP = 3

/**
 * How wide a text is in a plot, in pixels.
 * @example
 *
 * @internal
 */
export const measureText = (text: string, { size = 12, font, weight }: TextStyle, frame: PlotFrame): number => {
  const family = font ?? frame.font

  return readAtlas(frame.pixelRatio).measure(text, weight === undefined ? family : `${weight} ${family}`, size)
}

/**
 * A text cut to a width with an ellipsis, or nothing when too little of it would be left.
 * @example
 *
 * @internal
 */
export const cutText = (text: string, width: number, measure: (text: string) => number): string => {
  if (measure(text) <= width) return text

  // Part of a number is another number
  if (/\d/.test(text)) return ''

  for (let length = text.length - 1; length >= FEWEST_LETTERS; length--) {
    const cut = `${text.slice(0, length).trimEnd()}…`

    if (measure(cut) <= width) return cut
  }

  return ''
}

/**
 * Black or white, whichever reads better on a colour.
 * @example
 *
 * @internal
 */
export const chooseInk = ([red, green, blue]: ColorChannels): string => {
  const luminance = 0.2126 * red ** 2.2 + 0.7152 * green ** 2.2 + 0.0722 * blue ** 2.2

  return luminance > 0.36 ? DARK_INK : LIGHT_INK
}

const ACROSS = { left: 0, center: 0.5, right: 1 } as const

/**
 * Leaves out each text that would cover one before it.
 * @example
 *
 * @internal
 */
export const removeOverlaps = (texts: readonly PlacedText[], frame: PlotFrame): PlacedText[] => {
  const boxes: { left: number; right: number; top: number; bottom: number }[] = []

  return texts.filter(placed => {
    const { size = 12, align = 'center', x, y } = placed
    const width = measureText(placed.text, placed, frame)
    const left = x - width * ACROSS[align] - LABEL_GAP
    const box = { left, right: left + width + 2 * LABEL_GAP, top: y - size / 2 - LABEL_GAP, bottom: y + size / 2 + LABEL_GAP }
    const isFree = boxes.every(other => box.right < other.left || box.left > other.right || box.bottom < other.top || box.top > other.bottom)

    if (isFree) boxes.push(box)

    return isFree
  })
}
