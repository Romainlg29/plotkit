import { type BoxSummary, type NumberList, summarizeBox } from '@plotkit/core'

import { BarMark } from './BarMark.js'
import { CompositeMark } from './CompositeMark.js'
import type { ViewedMarkOptions } from './Mark.js'
import { ScatterMark } from './ScatterMark.js'
import { type SegmentData, SegmentMark } from './SegmentMark.js'
import { readBoxes, type ReadableParts } from './readableParts.js'
import type { MixCreator } from '../transitions/mixes.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `BoxPlotMark`. */
export interface BoxPlotMarkOptions extends ViewedMarkOptions, MovingMarkOptions {
  /** The values of each group, or what `summarizeBox` made of them elsewhere. Read once: pass another array after a change. */
  data: readonly (NumberList | BoxSummary)[]
  /** Where each box stands. Default: 0, 1, 2…, the categories of the x axis. */
  places?: NumberList
  /** In x values. Default: 0.6. */
  boxWidth?: number
  /** The colour of the boxes and the outliers. Default: the plot's ink. */
  fill?: string
  /** The opacity of the boxes. Default: 0.3. */
  opacity?: number
  /** The colour of the lines. Default: `fill`. */
  stroke?: string
  /** The width of the lines, in pixels. Default: 1.5. */
  strokeWidth?: number
  /** The radius of an outlier, in pixels; 0 leaves them out. Default: 2.5. */
  outlierRadius?: number
}

const isSummary = (group: NumberList | BoxSummary): group is BoxSummary => 'median' in group

const SUMMARY_NUMBERS = ['low', 'lowerQuartile', 'median', 'upperQuartile', 'high'] as const

const readSummary = (group: NumberList | BoxSummary | undefined): BoxSummary | null =>
  group === undefined || isSummary(group) ? (group ?? null) : summarizeBox(group)

/** Moves what is drawn of each group: its values have no counterparts in the new ones. Outliers change at once. */
const mixBoxes: MixCreator = (from, to, { match }) => {
  const last = to as BoxPlotMarkOptions['data']
  const first = (from ?? []) as BoxPlotMarkOptions['data']
  const pairs = last.map((group, i) => [readSummary(first[match === null ? i : match[i]!]), readSummary(group), group] as const)
  const isMoving = pairs.some(([start, end]) => start !== null && end !== null && SUMMARY_NUMBERS.some(name => start[name] !== end[name]))

  if (!isMoving) return null

  return progress =>
    pairs.map(([start, end, group]) =>
      start === null || end === null
        ? group
        : { ...end, ...Object.fromEntries(SUMMARY_NUMBERS.map(name => [name, start[name] + (end[name] - start[name]) * progress])) },
    )
}

/** What a box plot draws, from its groups. */
interface BoxShapes {
  readonly places: number[]
  readonly lower: number[]
  readonly upper: number[]
  readonly outliers: { readonly x: number[]; readonly y: number[] }
  readonly lines: SegmentData
}

/** How wide the ends of the whiskers are, next to the box. */
const CAP_PART = 0.5

const listShapes = (data: BoxPlotMarkOptions['data'], places: NumberList | undefined, boxWidth: number): BoxShapes => {
  const shapes: BoxShapes = { places: [], lower: [], upper: [], outliers: { x: [], y: [] }, lines: { x: [], y: [], toX: [], toY: [] } }
  const { x, y, toX, toY } = shapes.lines as { x: number[]; y: number[]; toX: number[]; toY: number[] }

  for (const [i, group] of data.entries()) {
    const box = isSummary(group) ? group : summarizeBox(group)

    if (box === null) continue

    const place = places?.[i] ?? i
    const half = boxWidth / 2
    const cap = half * CAP_PART

    shapes.places.push(place)
    shapes.lower.push(box.lowerQuartile)
    shapes.upper.push(box.upperQuartile)
    for (const outlier of box.outliers) {
      shapes.outliers.x.push(place)
      shapes.outliers.y.push(outlier)
    }

    // The median, the two whiskers and their ends
    x.push(place - half, place, place, place - cap, place - cap)
    toX.push(place + half, place, place, place + cap, place + cap)
    y.push(box.median, box.low, box.upperQuartile, box.low, box.high)
    toY.push(box.median, box.lowerQuartile, box.high, box.low, box.high)
  }

  return shapes
}

/**
 * How the values of some groups spread: a box around the middle half, a line at the median, whiskers to the usual extremes
 * and a dot for each outlier.
 *
 * @example
 * ```ts
 * import { AxesMark, BoxPlotMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: ['Before', 'After'] })
 * plot.add(new AxesMark({ y: 'Response (ms)' }), new BoxPlotMark({ data: [[12, 14, 15, 18, 40], [8, 9, 11, 12, 13]], fill: '#38bdf8' }))
 * ```
 */
export class BoxPlotMark extends CompositeMark<BoxPlotMarkOptions> {
  protected readonly boxes = new BarMark({ data: { x: [], y: [] }, base: [] })
  protected readonly lines = new SegmentMark({ data: { x: [], y: [] } })
  protected readonly outliers = new ScatterMark({ data: { x: [], y: [] } })
  protected shapesFor: Pick<BoxPlotMarkOptions, 'data' | 'places' | 'boxWidth'> | null = null

  constructor(options: BoxPlotMarkOptions) {
    super(options)
    this.compose(this.boxes, this.lines, this.outliers)
  }

  protected override get movingOptions(): MovingNames<BoxPlotMarkOptions> {
    return { data: mixBoxes, places: 'numbers' }
  }

  override readParts(): ReadableParts {
    const { data, places } = this.options

    return readBoxes(data, places)
  }

  protected override optionsChanged(): void {
    const { data, places, boxWidth = 0.6, fill, opacity = 0.3, stroke = fill, strokeWidth = 1.5, outlierRadius = 2.5, xView, yView } = this.options
    const { shapesFor } = this
    const views = { xView, yView } as ViewedMarkOptions
    const colors = { fill } as { fill?: string }

    if (shapesFor?.data !== data || shapesFor.places !== places || shapesFor.boxWidth !== boxWidth) {
      const shapes = listShapes(data, places, boxWidth)

      this.shapesFor = { data, boxWidth, ...(places === undefined ? {} : { places }) }
      this.boxes.setOptions({ data: { x: shapes.places, y: shapes.upper }, base: shapes.lower, barWidth: boxWidth })
      this.lines.setOptions({ data: shapes.lines })
      this.outliers.setOptions({ data: shapes.outliers })
    }

    this.boxes.setOptions({ ...views, ...colors, opacity })
    this.lines.setOptions({ ...views, ...({ stroke } as { stroke?: string }), width: strokeWidth })
    this.outliers.setOptions({ ...views, ...colors, radius: outlierRadius })
    this.outliers.visible = outlierRadius > 0
  }
}
