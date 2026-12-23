import type { InteractionArea } from './InteractionArea.js'
import { Interaction, type InteractionOptions } from './Interaction.js'
import { type KeyBinding, isPressOf } from './keys.js'

/** Where to read next: another sample of the same series, about a tenth of what is on screen further, an end, or another series. */
export type ReadMove = 'next' | 'previous' | 'nextPage' | 'previousPage' | 'first' | 'last' | 'nextSeries' | 'previousSeries'

/** A value that is read out, in parts and as it is said by default. */
export interface ReadValue {
  /** What the mark is called, or what its axis measures: `''` when neither says. */
  readonly series: string
  /** Whether it is the first one read of its series, which the default text then starts with. */
  readonly isNewSeries: boolean
  /** The place, as its axis writes it, or the name of a slice or a node. */
  readonly place: string
  /** The value there, or several of them. */
  readonly value: string
  readonly x: number
  readonly y: number
  /** The number of the sample, in the order of the data. */
  readonly index: number
  /** What is said when there is no `format`. */
  readonly text: string
}

/** Goes from value to value on a canvas, for a reader who cannot point at them. A plot canvas has one. */
export interface ValueReader {
  /** Moves, shows the value with the plot's cursor and says it. Returns whether there was anything to read. */
  read(move: ReadMove, format?: (value: ReadValue) => string): boolean
  /** Hides the cursor again. Returns whether something was being read. */
  stop(): boolean
}

/** The options of a `KeyRead`. Set a key to `[]` for none. */
export interface KeyReadOptions {
  /** Default: `'ArrowRight'`. */
  next?: KeyBinding
  /** Default: `'ArrowLeft'`. */
  previous?: KeyBinding
  /** A tenth of what is on screen further. Default: `'PageDown'`. */
  nextPage?: KeyBinding
  /** Default: `'PageUp'`. */
  previousPage?: KeyBinding
  /** Default: `'Home'`. */
  first?: KeyBinding
  /** Default: `'End'`. */
  last?: KeyBinding
  /** The same place in another series, or in the next plot of the canvas. Default: `'ArrowDown'`. */
  nextSeries?: KeyBinding
  /** Default: `'ArrowUp'`. */
  previousSeries?: KeyBinding
  /** Default: `'Escape'`. */
  stop?: KeyBinding
  /** What is said of a value. Default: its series when it is another one, its place and what is there. */
  format?: (value: ReadValue) => string
  /** What a screen reader says after the chart's label: how to read it, in the page's language. Default: in English. */
  hint?: string
}

const HINT = 'Use the arrow keys to read the values.'

/**
 * Reads the chart value by value with keys, once it has the focus: the cursor goes to each, so crosshairs and tooltips show it, and
 * a screen reader says it. A mark's `name` tells its series from the others.
 *
 * @example
 * ```ts
 * import { createDefaultInteractions, KeyRead } from '@plotkit/core'
 * import { Chart, CrosshairMark, LineMark } from '@plotkit/three'
 * const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')!, label: 'Load over a day' })
 * chart.add(new LineMark({ data: [2, 8, 3, 9], name: 'Load' }), new CrosshairMark({ lines: 'x' }))
 * chart.add(...createDefaultInteractions(), new KeyRead())
 * ```
 */
export class KeyRead extends Interaction<KeyReadOptions & InteractionOptions> {
  constructor(options: KeyReadOptions = {}) {
    super(options)
  }

  override get readingHint(): string {
    return this.options.hint ?? HINT
  }

  override keyDown(event: KeyboardEvent, { reader }: InteractionArea): boolean {
    if (reader === null) return false

    const { stop = 'Escape', format } = this.options

    if (isPressOf(stop, event)) return reader.stop()

    const move = this.findMove(event)

    return move !== null && reader.read(move, format)
  }

  protected findMove(event: KeyboardEvent): ReadMove | null {
    const { next = 'ArrowRight', previous = 'ArrowLeft', nextPage = 'PageDown', previousPage = 'PageUp' } = this.options
    const { first = 'Home', last = 'End', nextSeries = 'ArrowDown', previousSeries = 'ArrowUp' } = this.options
    const bindings = { next, previous, nextPage, previousPage, first, last, nextSeries, previousSeries }

    return (Object.keys(bindings) as ReadMove[]).find(move => isPressOf(bindings[move], event)) ?? null
  }
}
