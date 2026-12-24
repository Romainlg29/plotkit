import { BASELINE_OFFSETS, type PlacedText, TextMesh } from '../text/TextMesh.js'
import type { PlotFrame } from '../PlotFrame.js'
import type { SvgWriter } from './meshNumbers.js'
import { escapeText, writeElement, writeNumber, writePaint } from './svgText.js'

const ANCHORS = { left: undefined, center: 'middle', right: 'end' } as const

const writeText = (placed: PlacedText, { ink, font, readColor }: PlotFrame): string => {
  const { text, x, y, size = 12, weight, align = 'center', baseline = 'middle', angleDegrees = 0, color = ink, opacity = 1 } = placed
  const [red, green, blue, alpha] = readColor(color)
  const down = BASELINE_OFFSETS[baseline] * size
  const isTurned = angleDegrees !== 0

  return writeElement(
    'text',
    {
      x: isTurned ? 0 : x,
      y: isTurned ? down : y + down,
      transform: isTurned ? `translate(${writeNumber(x)} ${writeNumber(y)}) rotate(${writeNumber(angleDegrees)})` : undefined,
      // Two spaces in a row would be one: some programs know the attribute, browsers the property
      'xml:space': /\s{2}/.test(text) ? 'preserve' : undefined,
      style: /\s{2}/.test(text) ? 'white-space:pre' : undefined,
      'text-anchor': ANCHORS[align],
      'font-size': size,
      'font-weight': weight,
      'font-family': placed.font === font ? undefined : placed.font,
      ...writePaint('fill', [red, green, blue, alpha * opacity]),
    },
    escapeText(text),
  )
}

/**
 * Texts stay texts: they can be searched, and changed in a drawing program.
 *
 * @internal
 */
export const writeTexts: SvgWriter = mesh => {
  if (!(mesh instanceof TextMesh) || mesh.content === null) return null

  const { texts, frame } = mesh.content

  return writeElement(
    'g',
    { 'font-family': frame.font },
    texts
      .filter(({ text }) => text !== '')
      .map(text => writeText(text, frame))
      .join(''),
  )
}
