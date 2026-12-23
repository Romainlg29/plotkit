import { categoryColors, type FlowBand, layoutFlows, type LinkedNode, type NodeLink } from '@plotkit/core'

import { BarMark } from './BarMark.js'
import { CompositeMark } from './CompositeMark.js'
import { LabelMark } from './LabelMark.js'
import type { MarkExtent, MarkOptions, PlotPlace } from './Mark.js'
import { type Shape, ShapeMark } from './ShapeMark.js'
import { readList, type ReadableParts } from './readableParts.js'

/** The options of a `SankeyMark`. */
export interface SankeyMarkOptions extends MarkOptions {
  /** What the flows go between. Read once, with `links`: pass another array after a change. */
  nodes: readonly LinkedNode[]
  /** Each flow, from a node to another further on, and how much goes along it. */
  links: readonly NodeLink[]
  /** The colours of the nodes that have none, in turn. Default: `categoryColors`. */
  fills?: readonly string[]
  /** The end of a flow its colour comes from. Default: `'from'`. */
  linkColor?: 'from' | 'to'
  /** Default: 0.35. */
  linkOpacity?: number
  /** How wide a node is, as a part of the plot. Default: 0.02. */
  nodeWidth?: number
  /** Room between two nodes of a column, as a part of the plot. Default: 0.04. */
  nodeGap?: number
  /** Whether nodes say their names. Default: true. */
  labels?: boolean
  /** What a node says after its name. Default: nothing. */
  format?: (value: number) => string
  /** The size of the text, in pixels. Default: 12. */
  textSize?: number
}

type FlowLayout = ReturnType<typeof layoutFlows>

/** Points along each side of a band. */
const BAND_STEPS = 32
const LABEL_OFFSET = 7

/** A band that leaves and arrives level, as a shape. */
const createBand = ({ left, right, start, end, thickness }: FlowBand): Shape => {
  const above: number[] = []
  const below: number[] = []

  for (let i = 0; i <= BAND_STEPS; i++) {
    const part = i / BAND_STEPS
    const [first, last] = [3 * (1 - part) * part, part ** 3]
    const x = left + (right - left) * (first / 2 + last)
    const y = start + (end - start) * (first * part + last)

    above.push(x, y + thickness / 2)
    below.unshift(x, y - thickness / 2)
  }

  return [[[...above, ...below]]]
}

/**
 * How much flows from where to where, as bands as thick as their value: energy, money, visits. Nodes stand in columns by how many
 * steps come before them. Both axes run from 0 to 1. The plot's `hit` numbers the nodes first, then the links.
 *
 * @example
 * ```ts
 * import { Plot, SankeyMark } from '@plotkit/three'
 * const nodes = [{ name: 'Gas' }, { name: 'Wind' }, { name: 'Homes' }]
 * const links = [{ from: 'Gas', to: 'Homes', value: 3 }, { from: 'Wind', to: 'Homes', value: 5 }]
 * const plot = new Plot({ margin: 8 })
 * plot.add(new SankeyMark({ nodes, links, format: value => `${value} TWh` }))
 * ```
 */
export class SankeyMark extends CompositeMark<SankeyMarkOptions> {
  protected readonly bands = new ShapeMark({ shapes: [] })
  protected readonly bars = new BarMark({ data: { x: [], y: [] }, roundedCorners: 'all', cornerRadius: 2, minimumLength: 1 })
  protected readonly names = new LabelMark({ labels: [] })
  protected laidOut: { for: readonly unknown[]; layout: FlowLayout } | null = null

  constructor(options: SankeyMarkOptions) {
    super(options)
    this.compose(this.bands, this.bars, this.names)
  }

  /** Where the nodes and the bands are, in values of the plot. */
  get layout(): FlowLayout {
    const { nodes, links, nodeWidth, nodeGap } = this.options
    const inputs = [nodes, links, nodeWidth, nodeGap]

    if (this.laidOut === null || inputs.some((input, i) => input !== this.laidOut?.for[i])) {
      this.laidOut = {
        for: inputs,
        layout: layoutFlows(nodes, links, { ...(nodeWidth === undefined ? {} : { nodeWidth }), ...(nodeGap === undefined ? {} : { gap: nodeGap }) }),
      }
    }

    return this.laidOut.layout
  }

  override readExtent(): MarkExtent {
    return { x: [0, 1], y: [0, 1], yPadding: 0 }
  }

  override findPart(place: PlotPlace): number | null {
    const { nodes } = this.layout
    const { x, y } = place
    const node = nodes.findIndex(({ left, right, bottom, top }) => x >= left && x <= right && y >= bottom && y <= top)

    if (node !== -1) return node

    const band = this.bands.findPart(place)

    return band === null ? null : nodes.length + band
  }

  /** The nodes, then the flows between them. */
  override readParts(): ReadableParts {
    const { nodes, format } = this.options
    const { nodes: boxes, bands } = this.layout

    return readList(boxes.length + bands.length, index => {
      const box = boxes[index]
      const band = bands[index - boxes.length]

      if (box !== undefined) {
        const { left, right, bottom, top, value } = box

        return { x: (left + right) / 2, y: (bottom + top) / 2, name: nodes[index]!.name, values: [{ value: format?.(value) ?? value }] }
      }

      const { from, to, left, right, start, end, value } = band!

      return { x: (left + right) / 2, y: (start + end) / 2, name: `${nodes[from]!.name} – ${nodes[to]!.name}`, values: [{ value: format?.(value) ?? value }] }
    })
  }

  protected override optionsChanged(): void {
    const { nodes, fills = categoryColors, linkColor = 'from', linkOpacity = 0.35, labels = true, format, textSize = 12 } = this.options
    const previous = this.laidOut?.layout
    const { layout } = this
    const colors = nodes.map(({ color }, i) => color ?? fills[i % fills.length]!)

    if (layout !== previous) {
      this.bands.setOptions({ shapes: layout.bands.map(createBand) })
      this.bars.setOptions({
        data: { x: layout.nodes.map(({ left, right }) => (left + right) / 2), y: layout.nodes.map(({ top }) => top) },
        barWidth: layout.nodes.map(({ left, right }) => right - left),
        base: layout.nodes.map(({ bottom }) => bottom),
      })
    }

    const lastColumn = Math.max(...layout.nodes.map(({ column }) => column))

    this.bands.setOptions({ fills: layout.bands.map(band => colors[band[linkColor]]!), opacity: linkOpacity })
    this.bars.setOptions({ fills: colors })
    this.names.visible = labels
    this.names.setOptions({
      size: textSize,
      labels: layout.nodes.map(({ left, right, bottom, top, value, column }, i) => {
        // The names of the last column are inside the plot too
        const isLast = column === lastColumn && column > 0
        const { name } = nodes[i]!

        return {
          text: format === undefined ? name : `${name}  ${format(value)}`,
          x: isLast ? left : right,
          y: (bottom + top) / 2,
          align: isLast ? ('right' as const) : ('left' as const),
          offset: [isLast ? -LABEL_OFFSET : LABEL_OFFSET, 0] as const,
        }
      }),
    })
  }
}
