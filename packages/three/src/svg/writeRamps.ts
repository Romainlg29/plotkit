import { readRampColorAt } from '../materials/rampAtlas.js'
import type { SvgWriter } from './meshNumbers.js'
import { writeElement, writePaint } from './svgText.js'

const STOPS = 32

/**
 * The bar of a colour legend.
 *
 * @internal
 */
export const writeRamps: SvgWriter = ({ style, detail, paint }, { definitions }) => {
  const { x: left, y: top, z: right, w: bottom } = style
  const isUp = detail.y > 0.5
  const stops = Array.from({ length: STOPS + 1 }, (_empty, i) => {
    const [red, green, blue, alpha] = readRampColorAt(detail.x, i / STOPS)

    return writeElement('stop', { offset: i / STOPS, ...writePaint('stop', [red, green, blue, alpha * paint.w]) })
  })
  const direction = isUp ? { x1: 0, y1: 1, x2: 0, y2: 0 } : { x1: 0, y1: 0, x2: 1, y2: 0 }

  return writeElement('rect', {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    fill: definitions.add('linearGradient', direction, stops.join('')),
  })
}
