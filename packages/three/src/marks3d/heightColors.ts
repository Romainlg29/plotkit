import { createRampTable, type ColorRamp, type Domain, type NumberList, type PointSeries } from '@plotkit/core'

import { fadeOthers, type SampleColors, writeColors } from '../marks/pointColors.js'
import type { MarkColorScale } from '../marks/markColors.js'
import type { ColorReader } from '../PlotFrame.js'
import type { PointRange } from './PointPositions.js'

/** Colours by value, for marks with one colour per sample. */
export interface ValueColorOptions {
  /** Colours each sample by its value, from the first colour at the lowest to the last at the highest. */
  ramp?: ColorRamp
  /** What `ramp` colours by, in the order of the data. Default: the heights. */
  values?: NumberList
  /** The values of the ramp's first and last colours. Default: the lowest and highest. Set it for a stream, whose colours then stay. */
  valueRange?: Domain
}

/** The options that give each sample its colour. */
export interface SampleColorOptions extends ValueColorOptions {
  /** A colour per sample, in place of `fill`. */
  fills?: SampleColors
}

/** The same for marks that fade the samples not selected. */
interface WrittenColorOptions extends SampleColorOptions {
  selected?: NumberList | null
}

const findRange = (values: NumberList): Domain => {
  let lowest = Infinity
  let highest = -Infinity

  for (let i = 0; i < values.length; i++) {
    if (values[i]! < lowest) lowest = values[i]!

    if (values[i]! > highest) highest = values[i]!
  }

  return lowest <= highest ? [lowest, highest] : [0, 1]
}

/**
 * Whether samples have colours of their own, which the mark's `fill` then does not replace.
 * @example
 *
 * @internal
 */
export const hasOwnColors = ({ fills, ramp }: SampleColorOptions): boolean => fills !== undefined || ramp !== undefined

const readValueRange = ({ values, valueRange }: ValueColorOptions, series: PointSeries): Domain =>
  valueRange ?? (values === undefined ? series.readRange('z') : findRange(values)) ?? [0, 1]

/**
 * What the colours of samples stand for, where a ramp gives them.
 * @example
 *
 * @internal
 */
export const readColorScale = (options: SampleColorOptions, series: PointSeries): MarkColorScale | null =>
  options.ramp === undefined || options.fills !== undefined ? null : { ramp: options.ramp, range: readValueRange(options, series), source: series }

/**
 * Writes the colour of each sample and remembers from what, so that a stream writes only those of new ones.
 *
 * @internal
 */
export class SampleColorWriter {
  protected written: readonly unknown[] = []
  protected table: Uint8Array = new Uint8Array(0)

  /** Writes what changed: `range`, or everything when the options did. Returns what was written, or null. */
  write(
    target: Uint8Array,
    series: PointSeries,
    { options, range, readColor }: { options: WrittenColorOptions; range: PointRange | null; readColor: ColorReader },
  ): PointRange | null {
    const { fills, ramp, values, selected = null } = options
    const all = { from: series.firstIndex, to: series.endIndex }
    const valueRange = ramp === undefined ? [0, 1] : readValueRange(options, series)
    const sources = [fills, ramp, values, valueRange[0], valueRange[1], fills === undefined ? null : readColor, target, selected]
    const isRestyled = sources.some((source, i) => source !== this.written[i])

    if (!isRestyled && range === null) return null

    if (ramp !== undefined && ramp !== this.written[1]) this.table = createRampTable(ramp)

    this.written = sources
    // Numbered from the oldest sample, values and colours move on with a stream
    const part = isRestyled || [fills, values, selected ?? undefined].some(list => list !== undefined) ? all : range!

    if (fills !== undefined) writeColors(target, fills, { count: series.length, first: series.getSlot(series.firstIndex) }, readColor)
    else if (ramp === undefined) this.writeWhite(target, series, part)
    else this.writeRamp(target, series, { ...part, values, low: valueRange[0]!, high: valueRange[1]! })

    if (selected !== null) fadeOthers(target, { selected, first: series.firstIndex, count: series.length, readSlot: index => series.getSlot(index) })

    return part
  }

  /** For the mark's own colour to show. @hot */
  protected writeWhite(target: Uint8Array, series: PointSeries, { from, to }: PointRange): void {
    if (to - from >= series.length) {
      target.fill(255, 0, series.length * 4)

      return
    }

    for (let index = from; index < to; index++) {
      const slot = series.getSlot(index) * 4

      target.fill(255, slot, slot + 4)
    }
  }

  /** @hot */
  protected writeRamp(
    target: Uint8Array,
    series: PointSeries,
    { from, to, values, low, high }: PointRange & { values: NumberList | undefined; low: number; high: number },
  ): void {
    const { table } = this
    const steps = 255 / (high - low || 1)

    for (let index = from; index < to; index++) {
      const slot = series.getSlot(index)
      const value = values === undefined ? series.z[slot]! : values[index - series.firstIndex]!
      const entry = Math.max(0, Math.min(255, Math.round((value - low) * steps))) * 4

      target[slot * 4] = table[entry]!
      target[slot * 4 + 1] = table[entry + 1]!
      target[slot * 4 + 2] = table[entry + 2]!
      target[slot * 4 + 3] = table[entry + 3]!
    }
  }
}
