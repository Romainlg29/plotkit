import type { AxisView, ReadMove, ReadValue, ValueReader } from '@plotkit/core'

import type { AxisMark } from './marks/AxisMark.js'
import type { Mark } from './marks/Mark.js'
import type { ReadablePart, ReadableParts } from './marks/readableParts.js'
import type { Plot } from './Plot.js'
import { isMark } from './plotParts.js'
import type { PlacedPlots } from './PlotPointer.js'

/** A mark whose values can be read, and the plot it is in. */
interface ReadableSeries {
  readonly plot: Plot
  readonly mark: Mark
  readonly parts: ReadableParts
}

interface MarkViews {
  readonly x: AxisView
  readonly y: AxisView
  /** The heights of a 3D plot. */
  readonly z: AxisView | null
}

/** How near an edge of the plot a value may stand that a pan brought into view, as a fraction of what is shown. */
const EDGE = 0.1
const PAGES_IN_VIEW = 10

/** Seen by nobody and read by a screen reader: `display: none` would hide it from both. */
const HIDDEN_STYLE = 'position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap'

const readHint = (plot: Plot): string | null => plot.interactions.find(interaction => interaction.readingHint !== null)?.readingHint ?? null

/**
 * Whether one of its interactions reads its values.
 *
 * @internal
 */
export const isReadable = (plot: Plot): boolean => readHint(plot) !== null

const limit = (index: number, { first, end }: ReadableParts): number => Math.min(end - 1, Math.max(first, index))

const isWithin = (view: AxisView, value: number): boolean => {
  const fraction = view.toFraction(value)

  return fraction >= 0 && fraction <= 1
}

const readViews = ({ plot, mark }: ReadableSeries): MarkViews => {
  const { x = plot.x, y = plot.y } = mark.views

  // Asked for by name: importing `Plot3D` would put it in the bundle of every flat chart
  return { x, y, z: (plot as { z?: AxisView }).z ?? null }
}

/** Two marks can draw one series, such as a line over its area: the one with a name is read, or the first. */
const listSeriesOf = (plot: Plot): ReadableSeries[] => {
  const bySource = new Map<object, ReadableSeries>()

  for (const mark of plot.children as object[]) {
    const parts = isMark(mark) && mark.visible ? mark.readParts() : null

    if (parts === null || parts.end <= parts.first) continue

    const { source = parts } = parts
    const other = bySource.get(source)

    if (other === undefined || (other.mark.name === '' && (mark as Mark).name !== '')) bySource.set(source, { plot, mark: mark as Mark, parts })
  }

  return [...bySource.values()]
}

/** The nearest part with something to say from an index on, in one direction: a gap in a line is stepped over. */
const seek = (parts: ReadableParts, from: number, step: 1 | -1): number | null => {
  for (let index = from; index >= parts.first && index < parts.end; index += step) {
    if (parts.readPart(index) !== null) return index
  }

  return null
}

const seekAround = (parts: ReadableParts, from: number, step: 1 | -1): number | null => seek(parts, from, step) ?? seek(parts, from, step === 1 ? -1 : 1)

const readPlace = ({ x, y, place, isAcross = false }: ReadablePart): number => place ?? (isAcross ? y : x)

/** Pans a view until it shows a value, with some of what lies further. */
const bringIntoView = (view: AxisView, value: number): void => {
  const fraction = view.toFraction(value)

  if (!Number.isFinite(fraction) || (fraction >= 0 && fraction <= 1)) return

  view.panBy(fraction < 0 ? fraction - EDGE : fraction - 1 + EDGE)
}

/** How the axis that stands along a view writes its values, or the view itself when no axis says. */
const readWriting = (plot: Plot, view: AxisView): { title: string; write: (value: number) => string } => {
  let writing = { title: '', write: (value: number) => view.describe(value) }

  plot.traverse(object => {
    const axis = (object as Partial<AxisMark>).readWriting?.(view, plot.layout) ?? null

    if (axis === null) return

    const { title, format } = axis

    writing = { title: title || writing.title, write: format === undefined ? writing.write : value => format(view.round(value)) }
  })

  return writing
}

const describePart = (series: ReadableSeries, part: ReadablePart): { place: string; value: string; axisTitle: string } => {
  const { plot } = series
  const { x, y, z } = readViews(series)
  const [across, up] = [readWriting(plot, x), readWriting(plot, y)]

  if (part.z !== undefined) {
    return { place: part.name ?? `${across.write(part.x)}, ${up.write(part.y)}`, value: (z ?? y).describe(part.z), axisTitle: '' }
  }

  const { isAcross = false } = part
  const [along, measured] = isAcross ? [up, across] : [across, up]
  const values = part.values ?? [{ value: isAcross ? part.x : part.y }]
  const texts = values.map(({ name = '', value }) => `${name} ${typeof value === 'number' ? measured.write(value) : value}`.trim())

  return { place: part.name ?? along.write(readPlace(part)), value: texts.join(', '), axisTitle: measured.title }
}

/**
 * Goes through the values of a canvas' plots with keys: shows each with its plot's cursor, and has a screen reader say it.
 *
 * @internal
 */
export class PlotReader implements ValueReader {
  protected readonly plots: PlacedPlots
  /** Called before the cursor of a plot moves, which the pointer then leaves alone. */
  protected readonly takeCursor: (plot: Plot) => void
  protected current: { plot: Plot; mark: Mark; index: number } | null = null
  /** The mark whose name was said last. */
  protected said: Mark | null = null
  /** Where screen readers find what to say. Made for the first chart that is read. */
  protected region: HTMLElement | null = null

  constructor(plots: PlacedPlots, takeCursor: (plot: Plot) => void) {
    this.plots = plots
    this.takeCursor = takeCursor
    plots.element.addEventListener('blur', this.onBlur)
  }

  /** The plot being read. */
  get plot(): Plot | null {
    return this.current?.plot ?? null
  }

  dispose(): void {
    this.plots.element.removeEventListener('blur', this.onBlur)
    this.onBlur()
    this.region?.remove()
    this.region = null
  }

  forget(plot: Plot): void {
    if (this.current?.plot === plot) this.current = null
  }

  /** Tells screen readers whether the canvas is a picture, or something to go through with keys. */
  adaptElement(): void {
    const { element } = this.plots
    const hint = this.listPlots()
      .map(plot => readHint(plot))
      .find(text => text !== null)
    // Screen readers keep the arrows to themselves, except in an application
    const role = hint === undefined ? 'img' : 'application'

    if (element.getAttribute('role') !== role) element.setAttribute('role', role)

    if (hint === undefined) element.removeAttribute('aria-description')
    else if (element.getAttribute('aria-description') !== hint) element.setAttribute('aria-description', hint)

    // On the page before it has text, or its first one is not said
    if (hint !== undefined && this.region === null) this.region = this.createRegion()
  }

  read(move: ReadMove, format: (value: ReadValue) => string = ({ text }) => text): boolean {
    if (!this.isFocused()) return false

    const list = this.listPlots().flatMap(plot => (isReadable(plot) ? listSeriesOf(plot) : []))
    const next = this.findNext(list, move)

    if (next === null) return false

    this.show(next.series, next.index, format)

    return true
  }

  stop(): boolean {
    const { current } = this

    if (current === null || !this.isFocused()) return false

    this.onBlur()
    this.current = null

    return true
  }

  protected isFocused(): boolean {
    return this.plots.element.matches(':focus')
  }

  /** In the order they were added. */
  protected listPlots(): Plot[] {
    return this.plots
      .listPlots()
      .map(({ plot }) => plot)
      .toReversed()
  }

  protected findNext(list: readonly ReadableSeries[], move: ReadMove): { series: ReadableSeries; index: number } | null {
    const { current } = this
    const at = list.findIndex(({ mark }) => mark === current?.mark)
    const series = list[at] ?? this.findPointed(list)

    if (series === undefined) return null

    if (current === null || at === -1) {
      const index = this.findStart(series, move)

      return index === null ? null : { series, index }
    }

    if (move !== 'nextSeries' && move !== 'previousSeries') {
      const index = this.step(series, limit(current.index, series.parts), move)

      return index === null ? null : { series, index }
    }

    const other = list[at + (move === 'nextSeries' ? 1 : -1)] ?? series
    const index = other === series ? current.index : this.findBeside(series, other, current.index)

    return index === null ? null : { series: other, index }
  }

  /** The first series of the plot the pointer is on, or of the canvas. */
  protected findPointed(list: readonly ReadableSeries[]): ReadableSeries | undefined {
    return list.find(({ plot }) => plot.cursor.active && plot.cursor.source === plot) ?? list[0]
  }

  /** Where reading starts: what the cursor is on, or else the first value on screen. */
  protected findStart(series: ReadableSeries, move: ReadMove): number | null {
    const { plot, parts } = series
    const { cursor } = plot

    if (move === 'last') return seek(parts, parts.end - 1, -1)

    if (move === 'first' || parts.findNearest === undefined) return seek(parts, parts.first, 1)

    const { x } = readViews(series)

    if (cursor.active) return seekAround(parts, limit(parts.findNearest(cursor.x) ?? parts.first, parts), 1)

    const nearest = limit(parts.findNearest(x.start) ?? parts.first, parts)
    const isBefore = !isWithin(x, parts.readPart(nearest)?.x ?? x.start)

    return seekAround(parts, limit(nearest + (isBefore ? 1 : 0), parts), 1)
  }

  protected step(series: ReadableSeries, index: number, move: ReadMove): number | null {
    const { parts } = series

    if (move === 'first') return seek(parts, parts.first, 1)

    if (move === 'last') return seek(parts, parts.end - 1, -1)

    const direction = move === 'next' || move === 'nextPage' ? 1 : -1
    const isPage = move === 'nextPage' || move === 'previousPage'
    const next = index + direction * (isPage ? this.readPageLength(series) : 1)

    // Past the last value it stays there; a page that is cut short ends on it
    return seekAround(parts, limit(next, parts), direction)
  }

  protected readPageLength(series: ReadableSeries): number {
    const { parts } = series

    if (parts.pageLength !== undefined) return parts.pageLength

    const { x } = readViews(series)
    const [start = null, end = null] = [parts.findNearest?.(x.start), parts.findNearest?.(x.end)]
    const count = start === null || end === null ? parts.end - parts.first : Math.abs(end - start)

    return Math.max(1, Math.round(count / PAGES_IN_VIEW))
  }

  /** The same place in another series; without places in common, the same number. */
  protected findBeside(series: ReadableSeries, other: ReadableSeries, index: number): number | null {
    const part = series.parts.readPart(limit(index, series.parts))
    const nearest = part === null || part.isAcross === true ? null : other.parts.findNearest?.(readPlace(part))

    return seekAround(other.parts, limit(nearest ?? index, other.parts), 1)
  }

  protected show(series: ReadableSeries, index: number, format: (value: ReadValue) => string): void {
    const { plot, mark, parts } = series
    const part = parts.readPart(index)

    if (part === null) return

    const views = readViews(series)
    const { x, y, z } = part

    bringIntoView(views.x, x)
    bringIntoView(views.y, y)
    if (views.z !== null && z !== undefined) bringIntoView(views.z, z)

    this.takeCursor(plot)
    if (this.current !== null && this.current.plot !== plot) this.current.plot.cursor.leave()

    this.current = { plot, mark, index }
    // A cursor is in the values of its plot, and a second axis has others
    plot.pointAtPart(
      { mark, index },
      {
        x: views.x === plot.x ? x : plot.x.fromFraction(views.x.toFraction(x)),
        y: views.y === plot.y ? y : plot.y.fromFraction(views.y.toFraction(y)),
        ...(z !== undefined && { z }),
      },
    )
    this.say(series, index, part, format)
  }

  protected say(series: ReadableSeries, index: number, part: ReadablePart, format: (value: ReadValue) => string): void {
    const { mark } = series
    const { place, value, axisTitle } = describePart(series, part)
    const name = mark.name || axisTitle
    const isNewSeries = this.said !== mark
    const text = [place, value].filter(Boolean).join(': ')

    this.said = mark
    // Left out where nothing was drawn yet, and so nothing is read
    if (this.region === null) return

    this.region.textContent = format({
      series: name,
      isNewSeries,
      place,
      value,
      x: part.x,
      y: part.y,
      index,
      text: isNewSeries && name !== '' ? `${name}. ${text}` : text,
    })
  }

  protected createRegion(): HTMLElement {
    const region = document.createElement('div')

    region.style.cssText = HIDDEN_STYLE
    region.setAttribute('role', 'status')
    region.setAttribute('aria-live', 'polite')
    region.setAttribute('aria-atomic', 'true')
    this.plots.element.after(region)

    return region
  }

  /** The value stays where the reader was, for when they come back. */
  protected readonly onBlur = (): void => {
    this.said = null
    this.current?.plot.cursor.leave()
    if (this.region !== null) this.region.textContent = ''
  }
}
