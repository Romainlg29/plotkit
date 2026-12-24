import { estimateDensity, type NumberList, summarizeBox } from '@plotkit/core'

import { BarMark } from './BarMark.js'
import { CompositeMark } from './CompositeMark.js'
import type { MarkExtent, PlotPlace, ViewedMarkOptions } from './Mark.js'
import { ScatterMark } from './ScatterMark.js'
import { type Shape, ShapeMark } from './ShapeMark.js'
import { readBoxes, type ReadableParts } from './readableParts.js'

/** The options of a `ViolinMark`. */
export interface ViolinMarkOptions extends ViewedMarkOptions {
  /** The values of each group. Read once: pass another array after a change. */
  data: readonly NumberList[]
  /** Where each violin stands. Default: 0, 1, 2…, the categories of the x axis. */
  places?: NumberList
  /** How wide the widest part of each is, in x values. Default: 0.8. */
  violinWidth?: number
  /** How far each value spreads: more is smoother. Default: from how the values of the group spread. */
  bandwidth?: number
  /** Default: the plot's ink. */
  fill?: string
  /** A colour per group, in place of `fill`. */
  fills?: readonly string[]
  /** Default: 0.75. */
  opacity?: number
  /** The colour of the outlines. Default: none. */
  stroke?: string
  /** Whether a bar over the middle half and a dot at the median are drawn in each. Default: true. */
  quartiles?: boolean
}

const BAR_WIDTH = 0.07

/**
 * How the values of some groups spread, as shapes as wide as values are common there: two peaks show where a box plot hides them.
 *
 * @example
 * ```ts
 * import { AxesMark, Plot, ViolinMark } from '@plotkit/three'
 * const plot = new Plot({ x: ['Before', 'After'] })
 * plot.add(new AxesMark({ y: 'Response (ms)' }), new ViolinMark({ data: [[12, 14, 15, 18, 30], [8, 9, 11, 12, 13]], fill: '#8b5cf6' }))
 * ```
 */
export class ViolinMark extends CompositeMark<ViolinMarkOptions> {
  protected readonly shapes = new ShapeMark({ shapes: [] })
  protected readonly bars = new BarMark({ data: { x: [], y: [] }, base: [], fill: '#111827', cornerRadius: 3, roundedCorners: 'all' })
  protected readonly medians = new ScatterMark({ data: { x: [], y: [] }, radius: 2.5, fill: '#ffffff' })
  protected shapesFor: Pick<ViolinMarkOptions, 'data' | 'places' | 'violinWidth' | 'bandwidth'> | null = null

  constructor(options: ViolinMarkOptions) {
    super(options)
    this.compose(this.shapes, this.bars, this.medians)
  }

  override readExtent(): MarkExtent | null {
    const extent = this.shapes.readExtent()

    return extent === null ? null : { ...extent, yPadding: 0.05 }
  }

  override findPart(place: PlotPlace): number | null {
    return this.shapes.findPart(place)
  }

  override readParts(): ReadableParts {
    const { data, places } = this.options

    return readBoxes(data, places)
  }

  protected override optionsChanged(): void {
    const { data, places, violinWidth, bandwidth, xView, yView, fill, fills, opacity = 0.75, stroke, quartiles = true } = this.options
    const { shapesFor } = this
    const views = { xView, yView } as ViewedMarkOptions

    if (shapesFor?.data !== data || shapesFor.places !== places || shapesFor.violinWidth !== violinWidth || shapesFor.bandwidth !== bandwidth) {
      this.shapesFor = this.options
      this.writeGroups()
    }

    this.shapes.setOptions({ ...views, ...({ fill, fills, stroke } as { fill?: string }), opacity })
    this.bars.setOptions(views)
    this.medians.setOptions(views)
    this.bars.visible = quartiles
    this.medians.visible = quartiles
  }

  protected writeGroups(): void {
    const { data, places, violinWidth = 0.8, bandwidth } = this.options
    const boxes = data.flatMap((values, i) => {
      const box = summarizeBox(values)

      return box === null ? [] : [{ ...box, place: places?.[i] ?? i }]
    })
    const x = boxes.map(({ place }) => place)

    this.shapes.setOptions({
      shapes: data.map((values, i) => createViolin(values, { place: places?.[i] ?? i, width: violinWidth, bandwidth })),
    })
    this.bars.setOptions({
      data: { x, y: boxes.map(({ upperQuartile }) => upperQuartile) },
      base: boxes.map(({ lowerQuartile }) => lowerQuartile),
      barWidth: BAR_WIDTH * violinWidth,
    })
    this.medians.setOptions({ data: { x, y: boxes.map(({ median }) => median) } })
  }
}

/** The curve of a group on both sides of its place. */
const createViolin = (values: NumberList, { place, width, bandwidth }: { place: number; width: number; bandwidth: number | undefined }): Shape => {
  const density = estimateDensity(values, bandwidth === undefined ? {} : { bandwidth })

  if (density === null) return []

  const { places, densities } = density
  const scale = width / 2 / Math.max(...densities)
  const right = places.flatMap((value, i) => [place + densities[i]! * scale, value])
  const left = places.flatMap((_value, i) => {
    const from = places.length - 1 - i

    return [place - densities[from]! * scale, places[from]!]
  })

  return [[[...right, ...left]]]
}
