import type { PlotFrame } from '../PlotFrame.js'
import { chooseInk, cutText, measureText } from '../text/fitText.js'
import { type PlacedText, TextMesh, type TextStyle } from '../text/TextMesh.js'
import { placeValue } from './framePosition.js'
import { Mark, type MarkOptions } from './Mark.js'

/** Lines of text in a rectangle, whose corners are values of the plot. */
export interface LabelBox {
  readonly lines: readonly string[]
  /** In place of the first line where that is too long. */
  readonly short?: string
  readonly left: number
  readonly right: number
  readonly bottom: number
  readonly top: number
  /** Where a text beside the box starts, for one with slanted sides. Default: `right`. */
  readonly outside?: number
  /** What the text is drawn on, for an ink that reads well there. Default: the plot's ink. */
  readonly background?: string | undefined
}

/** The options of a `BoxLabelMark`. */
export interface BoxLabelMarkOptions extends MarkOptions, Pick<TextStyle, 'size' | 'weight' | 'font'> {
  boxes: readonly LabelBox[]
  /** Where the lines are in their box. Default: `'middle'`. */
  place?: 'topLeft' | 'middle'
  /** What happens to a text wider than its box: cut, or written on the right of it. Default: `'cut'`. */
  overflow?: 'cut' | 'beside'
}

/** Between a text and the edges of its box, in pixels. */
const PADDING = 5
const LINE_HEIGHT = 1.3

/** A box on screen, no larger than the plot's area. */
interface PixelBox {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

const placeBox = (box: LabelBox, frame: PlotFrame): PixelBox => {
  const [left, top] = placeValue(frame, box.left, box.top)
  const [right, bottom] = placeValue(frame, box.right, box.bottom)

  return {
    left: Math.max(left, frame.left),
    right: Math.min(right, frame.right),
    top: Math.max(top, frame.top),
    bottom: Math.min(bottom, frame.bottom),
  }
}

/**
 * Texts that belong in rectangles, and show as much as fits: more of them appear as the plot zooms in. For cartesian plots.
 *
 * @internal
 */
export class BoxLabelMark extends Mark<BoxLabelMarkOptions> {
  protected readonly mesh = new TextMesh()

  constructor(options: BoxLabelMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  override update(frame: PlotFrame): void {
    this.mesh.write(
      this.options.boxes.flatMap(box => this.fitBox(box, frame)),
      frame,
    )
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected fitBox(box: LabelBox, frame: PlotFrame): PlacedText[] {
    const { place = 'middle', overflow = 'cut', boxes: _boxes, layer: _layer, ...given } = this.options
    const { left, right, top, bottom } = placeBox(box, frame)
    const style = { size: 12, ...given }
    const step = style.size * LINE_HEIGHT
    const padding = Math.min(PADDING, (bottom - top - step) / 2)

    // Too low for a line, or out of the plot
    if (!(padding >= 0) || right <= left) return []

    const measure = (text: string): number => measureText(text, style, frame)
    const room = right - left - 2 * PADDING
    const isBeside = overflow === 'beside' && box.lines.some(line => measure(line) > room)
    const lines = isBeside ? box.lines : box.lines.map((line, i) => cutText(i === 0 && measure(line) > room ? (box.short ?? line) : line, room, measure))

    if ((lines[0] ?? '') === '') return []

    const shown = lines.slice(0, Math.floor((bottom - top - 2 * padding) / step + 1e-6)).filter(line => line !== '')
    const isCentered = place === 'middle'
    const firstLine = isCentered ? (top + bottom - (shown.length - 1) * step) / 2 : top + padding + step / 2
    const color = isBeside || box.background === undefined ? frame.ink : chooseInk(frame.readColor(box.background))

    return shown.map((text, i) => ({
      ...style,
      text,
      color,
      align: isCentered && !isBeside ? 'center' : 'left',
      x: readAnchor({ left, right: isBeside ? placeValue(frame, box.outside ?? box.right, box.top)[0] : right }, { isBeside, isCentered }),
      y: firstLine + i * step,
      // The name first: what comes after it says more about it
      opacity: i === 0 ? 1 : 0.8,
    }))
  }
}

const readAnchor = ({ left, right }: Pick<PixelBox, 'left' | 'right'>, { isBeside, isCentered }: { isBeside: boolean; isCentered: boolean }): number => {
  if (isBeside) return right + PADDING

  return isCentered ? (left + right) / 2 : left + PADDING
}
