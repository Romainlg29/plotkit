/** Red, green, blue and alpha from 0 to 1, in sRGB, as CSS writes them. */
export type ColorChannels = readonly [red: number, green: number, blue: number, alpha: number]

const HEXADECIMAL = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i

const parseHexadecimal = (text: string): ColorChannels => {
  const isShort = text.length <= 5
  const readChannel = (index: number): number => {
    const digits = isShort ? text.charAt(1 + index).repeat(2) : text.slice(1 + index * 2, 3 + index * 2)

    return digits === '' ? 1 : Number.parseInt(digits, 16) / 255
  }

  return [readChannel(0), readChannel(1), readChannel(2), readChannel(3)]
}

let probe: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null | undefined

const createProbe = (): typeof probe =>
  typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })

/** Lets the browser read what only it knows: names, `oklch()`, `color-mix()`. One pixel holds the answer. */
const readWithBrowser = (text: string): ColorChannels | null => {
  probe ??= createProbe()
  if (probe === null || probe === undefined) return null

  probe.fillStyle = '#010203'
  probe.fillStyle = text
  if (probe.fillStyle === '#010203') return null

  probe.clearRect(0, 0, 1, 1)
  probe.fillRect(0, 0, 1, 1)
  const [red = 0, green = 0, blue = 0, alpha = 0] = probe.getImageData(0, 0, 1, 1).data

  return [red / 255, green / 255, blue / 255, alpha / 255]
}

const MAXIMUM_CACHED_COLORS = 4096
const cache = new Map<string, ColorChannels>()

/**
 * Reads any CSS colour. Hexadecimal ones are read anywhere, the others (`'tomato'`, `'oklch(0.7 0.15 200)'`) by the browser.
 *
 * @example
 * ```ts
 * import { parseColor } from '@plotkit/core'
 * const [red, green, blue, alpha] = parseColor('#38bdf8')
 * ```
 */
export const parseColor = (text: string): ColorChannels => {
  const known = cache.get(text)

  if (known !== undefined) return known

  const channels = HEXADECIMAL.test(text) ? parseHexadecimal(text) : readWithBrowser(text)

  if (channels === null) throw new Error(`parseColor: "${text}" is not a CSS colour this environment can read. Use a hexadecimal one, like #38bdf8.`)

  // A page that animates a colour makes a new string per frame
  if (cache.size >= MAXIMUM_CACHED_COLORS) cache.clear()

  cache.set(text, channels)

  return channels
}
