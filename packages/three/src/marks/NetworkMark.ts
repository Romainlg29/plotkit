import { categoryColors, layoutNetwork, type LinkedNode, type NodeLink, type NumberList, resolveLinks } from '@plotkit/core'

import { CompositeMark } from './CompositeMark.js'
import { LabelMark } from './LabelMark.js'
import type { MarkExtent, MarkOptions, PlotPlace } from './Mark.js'
import { ScatterMark } from './ScatterMark.js'
import { SegmentMark } from './SegmentMark.js'
import { readList, type ReadableParts } from './readableParts.js'

/** A node of a network. */
export interface NetworkNode extends LinkedNode {
  /** How large its disc is, by area. Default: how many links it has. */
  readonly value?: number
}

/** The options of a `NetworkMark`. */
export interface NetworkMarkOptions extends MarkOptions {
  /** Read once, with `links`: pass another array after a change. */
  nodes: readonly NetworkNode[]
  links: readonly NodeLink[]
  /** Where each node is. Default: `layoutNetwork` puts linked nodes close, from 0 to 1 on both axes. */
  places?: { readonly x: NumberList; readonly y: NumberList }
  /** The colour of nodes that have none. Default: the first of `categoryColors`. */
  fill?: string
  /** The radius of the largest node, in pixels. Default: 12. */
  radius?: number
  /** The colour of links. Default: the plot's ink. */
  stroke?: string
  /** The width of links, in pixels. Default: 1. */
  strokeWidth?: number
  /** Default: 0.25. */
  linkOpacity?: number
  /** Whether nodes say their names, the largest first, where no other is in the way. Default: true. */
  labels?: boolean
  /** The size of the text, in pixels. Default: 11. */
  textSize?: number
}

/** The smallest node, next to the largest. */
const SMALLEST = 0.25
const MARGIN = 0.1

type Places = NonNullable<NetworkMarkOptions['places']>

/**
 * Things and the links between them: people, pages, machines. Linked ones are close together. Give the plot `aspect: 1`, and
 * the names of small nodes appear as it zooms in.
 *
 * @example
 * ```ts
 * import { NetworkMark, Plot } from '@plotkit/three'
 * const nodes = [{ name: 'Ada' }, { name: 'Grace' }, { name: 'Alan', color: 'tomato' }]
 * const links = [{ from: 'Ada', to: 'Grace' }, { from: 'Grace', to: 'Alan' }]
 * const plot = new Plot({ aspect: 1, margin: 16 })
 * plot.add(new NetworkMark({ nodes, links }))
 * ```
 */
export class NetworkMark extends CompositeMark<NetworkMarkOptions> {
  protected readonly lines = new SegmentMark({ data: { x: [], y: [] } })
  protected readonly discs = new ScatterMark({ data: { x: [], y: [] } })
  protected readonly names = new LabelMark({ labels: [], overlap: 'hide' })
  protected placed: { nodes: readonly NetworkNode[]; links: readonly NodeLink[]; places: Places } | null = null

  constructor(options: NetworkMarkOptions) {
    super(options)
    this.compose(this.lines, this.discs, this.names)
  }

  /** Where each node is. */
  get places(): Places {
    const { nodes, links, places } = this.options

    if (places !== undefined) return places

    if (this.placed?.nodes !== nodes || this.placed.links !== links) this.placed = { nodes, links, places: layoutNetwork(nodes, links) }

    return this.placed.places
  }

  override readExtent(): MarkExtent | null {
    const { x, y } = this.discs.readExtent()

    if (x === null || x === undefined || y === null || y === undefined) return null

    // The same room on every side, for the discs at the edges
    const room = MARGIN * (Math.max(x[1] - x[0], y[1] - y[0]) || 1)

    return { x: [x[0] - room, x[1] + room], y: [y[0] - room, y[1] + room], yPadding: 0 }
  }

  override findPart(place: PlotPlace): number | null {
    return this.discs.findPart(place)
  }

  /** Each node, and what it is linked to. */
  override readParts(): ReadableParts {
    const { nodes, links } = this.options
    const { x, y } = this.places
    const resolved = resolveLinks(nodes, links)

    return readList(nodes.length, index => ({
      x: x[index]!,
      y: y[index]!,
      name: nodes[index]!.name,
      values: resolved.filter(({ from, to }) => from === index || to === index).map(({ from, to }) => ({ value: nodes[from === index ? to : from]!.name })),
    }))
  }

  protected override optionsChanged(): void {
    const { nodes, links, fill = categoryColors[0]!, radius = 12, stroke, strokeWidth = 1, linkOpacity = 0.25, labels = true, textSize = 11 } = this.options
    const { x, y } = this.places
    const resolved = resolveLinks(nodes, links)
    const sizes = measureNodes(nodes, resolved)
    const order = sizes.map((_size, i) => i).toSorted((first, second) => sizes[second]! - sizes[first]!)

    if (x.length < nodes.length || y.length < nodes.length) throw new Error(`NetworkMark: places needs an x and a y per node: ${nodes.length} of each.`)

    this.lines.setOptions({
      data: {
        x: resolved.map(({ from }) => x[from]!),
        y: resolved.map(({ from }) => y[from]!),
        toX: resolved.map(({ to }) => x[to]!),
        toY: resolved.map(({ to }) => y[to]!),
      },
      ...({ stroke } as { stroke?: string }),
      width: strokeWidth,
      opacity: linkOpacity,
    })
    this.discs.setOptions({ data: { x, y }, sizes, radius, fills: nodes.map(({ color }) => color ?? fill) })
    this.names.visible = labels
    this.names.setOptions({
      size: textSize,
      align: 'left',
      labels: order.map(i => ({ text: nodes[i]!.name, x: x[i]!, y: y[i]!, offset: [sizes[i]! * radius + 3, 0] as const })),
    })
  }
}

/** The radius of each node next to the largest: their areas are their values. */
const measureNodes = (nodes: readonly NetworkNode[], links: readonly { readonly from: number; readonly to: number }[]): number[] => {
  const degrees = nodes.map(() => 0)

  for (const { from, to } of links) {
    degrees[from]!++
    degrees[to]!++
  }

  const values = nodes.map(({ value }, i) => value ?? degrees[i]!)
  const largest = values.reduce((most, value) => Math.max(most, value), 0) || 1

  return values.map(value => Math.max(SMALLEST, Math.sqrt(Math.max(0, value) / largest)))
}
