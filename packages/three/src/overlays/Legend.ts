import type { Mark } from '../marks/Mark.js'
import type { MarkSwatch } from '../marks/markColors.js'
import type { Plot } from '../Plot.js'
import type { PlotFrame, PlotMargin } from '../PlotFrame.js'
import { isMark } from '../plotParts.js'
import { Overlay, type OverlayOptions, type OverlayPlace } from './Overlay.js'

/** A name in a legend. */
export interface LegendEntry extends Partial<MarkSwatch> {
  readonly name: string
  /** The marks it stands for: it shows, hides and points out all of them. Without any, it is only a name. */
  readonly marks?: readonly Mark[]
}

/** The options of a `Legend`. */
export interface LegendOptions extends OverlayOptions {
  /** `'top'` and `'bottom'` are outside the axes, and the plot makes room; the corners are over the data. Default: `'top'`. */
  place?: 'top' | 'bottom' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'
  /** What it lists. Default: the marks of the plot with a `name`; those with the same one share an entry. */
  entries?: readonly LegendEntry[]
  /** Whether a click hides a mark and pointing at a name fades the others. Default: true. */
  interactive?: boolean
}

/** Between the legend and what is next to it, in pixels. */
const GAP = 8
/** How faded the marks are that the reader does not point at. */
const FADED = 0.8

const SWATCHES = {
  box: { width: '10px', height: '10px', borderRadius: '2px' },
  dot: { width: '8px', height: '8px', borderRadius: '50%' },
  line: { width: '16px', height: '2px', borderRadius: '1px' },
} as const

/** What an entry looks like now. */
interface ShownEntry {
  readonly entry: LegendEntry
  readonly isVisible: boolean
}

/**
 * The names of the marks beside their colours. A click on one hides its marks, pointing at it fades the others, and both work from the
 * keyboard. Give marks a `name` to have them listed. It is HTML: style it with a `className`.
 *
 * @example
 * ```ts
 * import { AxesMark, Chart, Legend, LineMark } from '@plotkit/three'
 * const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')! })
 * chart.add(
 *   new AxesMark(),
 *   new LineMark({ name: 'North', data: [2, 8, 3, 9], stroke: 'teal' }),
 *   new LineMark({ name: 'South', data: [4, 1, 6, 5], stroke: 'tomato' }),
 *   new Legend(),
 * )
 * ```
 */
export class Legend extends Overlay<LegendOptions> {
  protected shown: readonly ShownEntry[] = []
  protected shownIn: HTMLElement | null = null
  protected pointedAt: string | null = null
  protected size = { width: -1, height: 0 }
  /** From the plot's area to where the axes end. */
  protected offset = 0

  /** What it lists now: the entries given, or the marks with a name. */
  get entries(): readonly LegendEntry[] {
    const { options, plot } = this

    if (options.entries !== undefined) return options.entries

    const named = new Map<string, Mark[]>()

    for (const mark of plot?.children ?? []) {
      if (isMark(mark) && mark.name !== '') named.set(mark.name, [...(named.get(mark.name) ?? []), mark])
    }

    // The mark painted last is the one the eye follows, such as the line over its area
    return [...named].map(([name, marks]) => ({ name, marks, ...marks.at(-1)!.swatch }))
  }

  /** Hides the marks of a name, or shows them again. */
  toggle(name: string): void {
    const { plot } = this
    const marks = this.listMarks(name)
    const isVisible = marks.some(mark => mark.visible)

    for (const mark of marks) mark.visible = !isVisible

    // Another highlight than of a mark now hidden
    this.highlight(isVisible ? null : this.pointedAt)
    plot?.invalidate()
  }

  /** Fades every other mark listed; null for none. */
  highlight(name: string | null): void {
    this.pointedAt = name
    const isShown = name !== null && this.listMarks(name).some(mark => mark.visible)

    for (const entry of this.entries) {
      for (const mark of entry.marks ?? []) mark.fadeTo(isShown && entry.name !== name ? FADED : 0)
    }
  }

  override disconnect(): void {
    this.highlight(null)
    super.disconnect()
  }

  override setOptions(options: Partial<LegendOptions>): void {
    super.setOptions(options)
    this.size.width = -1
    this.plot?.invalidate()
  }

  override measureOutside(frame: PlotFrame, margin: PlotMargin): void {
    const { place = 'top' } = this.options

    if (this.stage === null || (place !== 'top' && place !== 'bottom')) return

    this.refresh()
    this.offset = margin[place]
    margin[place] += this.measureHeight(frame.width) + GAP
  }

  protected override findPlace({ layout }: Plot): OverlayPlace | null {
    const { place = 'top' } = this.options

    this.refresh()
    if (this.shown.length === 0) return null

    if (place === 'top') return { x: GAP, y: layout.top - this.offset - GAP / 2, shiftX: '0px', shiftY: '-100%' }

    if (place === 'bottom') return { x: GAP, y: layout.bottom + this.offset + GAP / 2, shiftX: '0px', shiftY: '0px' }

    const isLeft = place.endsWith('Left')
    const isTop = place.startsWith('top')

    return {
      x: isLeft ? layout.left + GAP : layout.right - GAP,
      y: isTop ? layout.top + GAP : layout.bottom - GAP,
      shiftX: isLeft ? '0px' : '-100%',
      shiftY: isTop ? '0px' : '-100%',
    }
  }

  protected listMarks(name: string): readonly Mark[] {
    return this.entries.filter(entry => entry.name === name).flatMap(({ marks = [] }) => marks)
  }

  /** Reads its height only when it may be another, for the page then has to be laid out. */
  protected measureHeight(plotWidth: number): number {
    const width = plotWidth - 2 * GAP

    if (width !== this.size.width) {
      this.element.style.maxWidth = `${width}px`
      this.size = { width, height: this.element.offsetHeight }
    }

    return this.size.height
  }

  /** Writes the entries again when one of them changed. */
  protected refresh(): void {
    const shown = this.entries.map(entry => ({ entry, isVisible: entry.marks?.some(mark => mark.visible) ?? true }))
    const { element } = this

    if (element === this.shownIn && shown.length === this.shown.length && shown.every((next, i) => isSameEntry(next, this.shown[i]!))) return

    // A button pressed keeps the keyboard's focus
    const focused = [...element.children].indexOf(document.activeElement as Element)

    Object.assign(element.style, { display: 'flex', flexWrap: 'wrap', width: 'max-content' })
    if (this.options.className === undefined && element.className === '') Object.assign(element.style, { gap: '4px 14px', fontSize: '12px' })

    element.replaceChildren(...shown.map(entry => this.createEntry(entry)))
    if (focused !== -1) (element.children[focused] as HTMLElement | undefined)?.focus()

    this.shown = shown
    this.shownIn = element
    this.size.width = -1
  }

  protected createEntry({ entry, isVisible }: ShownEntry): HTMLElement {
    const { name, color = 'currentColor', shape = 'box', marks } = entry
    const isButton = this.options.interactive !== false && marks !== undefined && marks.length > 0
    const element = document.createElement(isButton ? 'button' : 'span')
    const swatch = document.createElement('span')

    Object.assign(element.style, { display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: isVisible ? '' : '0.45' })
    Object.assign(swatch.style, SWATCHES[shape], { flex: 'none' })
    swatch.style.background = color
    element.append(swatch, name)
    if (!isButton) return element

    Object.assign(element.style, { padding: '0', border: '0', background: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer' })
    element.setAttribute('type', 'button')
    element.setAttribute('aria-pressed', String(isVisible))
    element.addEventListener('click', () => this.toggle(name))
    for (const type of ['pointerenter', 'focus']) element.addEventListener(type, () => this.highlight(name))

    for (const type of ['pointerleave', 'blur']) element.addEventListener(type, () => this.highlight(null))

    return element
  }
}

const isSameEntry = (first: ShownEntry, second: ShownEntry): boolean =>
  first.isVisible === second.isVisible &&
  first.entry.name === second.entry.name &&
  first.entry.color === second.entry.color &&
  first.entry.shape === second.entry.shape &&
  first.entry.marks?.length === second.entry.marks?.length &&
  (first.entry.marks ?? []).every((mark, i) => mark === second.entry.marks![i])
