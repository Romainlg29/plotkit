import { categoryColors, type NumberList } from '@plotkit/core'

import { BoxLabelMark } from './BoxLabelMark.js'
import { CompositeMark } from './CompositeMark.js'
import type { MarkExtent, MarkOptions, PlotPlace } from './Mark.js'
import { type Shape, ShapeMark } from './ShapeMark.js'
import { readList, type ReadableParts } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `FunnelMark`. */
export interface FunnelMarkOptions extends MarkOptions, MovingMarkOptions {
  /** What is left at each stage, from the first at the top. Read once: pass another array after a change. */
  data: NumberList
  /** What each stage is called. Default: only its value is written. */
  names?: readonly string[]
  /** A colour per stage. Default: all of the first of `categoryColors`, each fainter than the one before. */
  fills?: readonly string[]
  /** `'slope'` narrows each stage to the width of the next; `'steps'` keeps its sides straight. Default: `'slope'`. */
  sides?: 'slope' | 'steps'
  /** Room between two stages, as a part of the height of one. Default: 0.06. */
  gap?: number
  /** What a stage says under its name, from its value and its number. Default: the value, and its part of the first. */
  format?: (value: number, index: number) => string
  /** Whether stages say their names and values. Default: true. */
  labels?: boolean
  /** The size of the text, in pixels. Default: 12. */
  textSize?: number
}

/** A stage around the middle, from its own width to that of the next. */
const createStage = ({ width, nextWidth, place, gap }: { width: number; nextWidth: number; place: number; gap: number }): Shape => {
  const [top, bottom] = [place + 0.5 - gap / 2, place - 0.5 + gap / 2]

  return [[[-width / 2, top, width / 2, top, nextWidth / 2, bottom, -nextWidth / 2, bottom]]]
}

/** The first is whole, the last this much of its colour. */
const FAINTEST = 0.6

const fadeColors = (count: number): string[] =>
  Array.from({ length: count }, (_empty, i) => {
    const part = Math.round((1 - ((1 - FAINTEST) * i) / Math.max(1, count - 1)) * 255)

    return `${categoryColors[0]}${part.toString(16).padStart(2, '0')}`
  })

/**
 * How many are left after each stage: visitors, sign-ups, buyers. A stage is as wide as its value, around 0, and one high.
 *
 * @example
 * ```ts
 * import { FunnelMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ margin: 8, interactive: false })
 * plot.add(new FunnelMark({ data: [1200, 640, 280], names: ['Visits', 'Sign-ups', 'Orders'] }))
 * ```
 */
export class FunnelMark extends CompositeMark<FunnelMarkOptions> {
  protected readonly stages = new ShapeMark({ shapes: [] })
  protected readonly texts = new BoxLabelMark({ boxes: [], overflow: 'beside', weight: 600 })

  constructor(options: FunnelMarkOptions) {
    super(options)
    this.compose(this.stages, this.texts)
  }

  protected override get movingOptions(): MovingNames<FunnelMarkOptions> {
    return { data: 'numbers' }
  }

  protected override readEntry(name: keyof FunnelMarkOptions): number | NumberList | null {
    return name === 'data' ? 0 : null
  }

  override readExtent(): MarkExtent | null {
    const { data } = this.options
    const widest = Math.max(...Array.from(data))

    return data.length === 0 ? null : { x: [-widest / 2, widest / 2], y: [-0.5, data.length - 0.5], yPadding: 0 }
  }

  override findPart(place: PlotPlace): number | null {
    return this.stages.findPart(place)
  }

  override readParts(): ReadableParts {
    const { data, names, format = createPercentFormat(data) } = this.options

    return readList(data.length, index => ({
      x: 0,
      y: data.length - 1 - index,
      name: names?.[index] ?? String(index + 1),
      values: [{ value: format(data[index]!, index) }],
    }))
  }

  protected override optionsChanged(): void {
    const { data, names, sides = 'slope', gap = 0.06, labels = true, textSize = 12 } = this.options
    const { data: written } = this.wantedOptions
    const { fills, format = createPercentFormat(written) } = this.options
    const values = Array.from(data)
    const isFaded = fills === undefined

    this.stages.setOptions({
      shapes: values.map((width, i) =>
        createStage({ width, nextWidth: sides === 'slope' ? (values[i + 1] ?? width) : width, place: values.length - 1 - i, gap }),
      ),
      fills: fills ?? fadeColors(values.length),
    })
    this.texts.visible = labels
    this.texts.setOptions({
      size: textSize,
      boxes: values.map((value, i) => {
        const width = sides === 'slope' ? (value + (values[i + 1] ?? value)) / 2 : value
        const place = values.length - 1 - i

        return {
          lines: [...(names?.[i] === undefined ? [] : [names[i]]), format(written[i]!, i)],
          left: -width / 2,
          right: width / 2,
          outside: value / 2,
          bottom: place - 0.5 + gap / 2,
          top: place + 0.5 - gap / 2,
          background: isFaded ? categoryColors[0] : fills[i],
        }
      }),
    })
  }
}

const createPercentFormat =
  (data: NumberList) =>
  (value: number): string =>
    `${value.toLocaleString('en')} (${Math.round((value / (data[0] ?? 1)) * 100)}%)`
