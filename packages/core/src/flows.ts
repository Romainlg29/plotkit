import { type LinkedNode, type NodeLink, resolveLinks } from './links.js'

/** Where a node of a Sankey diagram stands, in a square from 0 to 1 whose y goes up. */
export interface FlowNode {
  readonly left: number
  readonly right: number
  readonly bottom: number
  readonly top: number
  /** What comes in or goes out, whichever is more. */
  readonly value: number
  /** 0 for the first column. */
  readonly column: number
}

/** A band from one node to another. It is as thick all along. */
export interface FlowBand {
  readonly from: number
  readonly to: number
  readonly value: number
  readonly left: number
  readonly right: number
  /** The middle of the band where it leaves, and where it arrives. */
  readonly start: number
  readonly end: number
  readonly thickness: number
}

/** The options of `layoutFlows`. */
export interface FlowLayoutOptions {
  /** How wide a node is. Default: 0.02. */
  readonly nodeWidth?: number
  /** Room between two nodes of a column. Default: 0.04. */
  readonly gap?: number
}

/** A node while it is being placed. */
interface PlacedNode {
  column: number
  value: number
  middle: number
  height: number
  readonly incoming: number[]
  readonly outgoing: number[]
}

type PlacedLink = ReturnType<typeof resolveLinks>[number]

const PASSES = 24
/** A column takes no more than this part of its height for gaps. */
const MOST_GAPS = 0.4

/** Each node goes one column after the last of those before it. */
const findColumns = (nodes: PlacedNode[], links: readonly PlacedLink[]): number => {
  const waiting = nodes.map(({ incoming }) => incoming.length)
  const ready = nodes.flatMap((_node, i) => (waiting[i] === 0 ? [i] : []))

  // It grows as it is read
  for (const index of ready) {
    const { outgoing, column } = nodes[index]!

    for (const link of outgoing) {
      const { to } = links[link]!

      nodes[to]!.column = Math.max(nodes[to]!.column, column + 1)
      if (--waiting[to]! === 0) ready.push(to)
    }
  }

  if (ready.length < nodes.length) throw new Error('layoutFlows: the links go round in a circle. A flow only goes forward: take one of them out.')

  return Math.max(0, ...nodes.map(({ column }) => column))
}

/** Pushes the nodes of a column apart, and back between 0 and 1. */
const separate = (column: PlacedNode[], gap: number): void => {
  let edge = 0

  column.sort((first, second) => first.middle - second.middle)
  for (const node of column) {
    node.middle = Math.max(node.middle, edge + node.height / 2)
    edge = node.middle + node.height / 2 + gap
  }

  edge = 1
  for (const node of column.toReversed()) {
    node.middle = Math.min(node.middle, edge - node.height / 2)
    edge = node.middle - node.height / 2 - gap
  }
}

/** Where those a node is linked to are, on average, or null when it has none on that side. */
const findPull = (
  own: readonly number[],
  end: 'from' | 'to',
  { links, nodes }: { links: readonly PlacedLink[]; nodes: readonly PlacedNode[] },
): number | null => {
  let sum = 0
  let weight = 0

  for (const link of own) {
    const { [end]: other, value } = links[link]!

    sum += nodes[other]!.middle * value
    weight += value
  }

  return weight > 0 ? sum / weight : null
}

/** Moves nodes towards those they are linked to, from the left and from the right in turn. */
const relax = (columns: PlacedNode[][], nodes: readonly PlacedNode[], { links, gap }: { links: readonly PlacedLink[]; gap: number }): void => {
  for (let pass = 0; pass < PASSES; pass++) {
    const isForward = pass % 2 === 0
    const strength = 0.98 ** pass

    for (const column of isForward ? columns : columns.toReversed()) {
      for (const node of column) {
        const pull = isForward ? findPull(node.incoming, 'from', { links, nodes }) : findPull(node.outgoing, 'to', { links, nodes })

        node.middle += ((pull ?? node.middle) - node.middle) * strength
      }

      separate(column, gap)
    }
  }
}

/** Stacks the ends of the bands on each side of a node, in the order of the nodes they go to. */
const stackEnds = (
  nodes: readonly PlacedNode[],
  { links, scale, side }: { links: readonly PlacedLink[]; scale: number; side: 'incoming' | 'outgoing' },
): number[] => {
  const middles = links.map(() => 0)

  for (const node of nodes) {
    const readOther = (link: number): number => nodes[side === 'incoming' ? links[link]!.from : links[link]!.to]!.middle
    const own = node[side].toSorted((first, second) => readOther(first) - readOther(second))
    const total = own.reduce((sum, link) => sum + links[link]!.value, 0) * scale
    let edge = node.middle - total / 2

    for (const link of own) {
      const thickness = links[link]!.value * scale

      middles[link] = edge + thickness / 2
      edge += thickness
    }
  }

  return middles
}

/**
 * Lays nodes and the flows between them out as a Sankey diagram, in columns from left to right, in a square from 0 to 1. Flows must
 * not go round in a circle.
 *
 * @example
 * ```ts
 * import { layoutFlows } from '@plotkit/core'
 * const nodes = [{ name: 'Gas' }, { name: 'Wind' }, { name: 'Power' }]
 * const { bands } = layoutFlows(nodes, [{ from: 'Gas', to: 'Power', value: 3 }, { from: 'Wind', to: 'Power', value: 5 }])
 * ```
 */
export const layoutFlows = (
  names: readonly LinkedNode[],
  flows: readonly NodeLink[],
  { nodeWidth = 0.02, gap = 0.04 }: FlowLayoutOptions = {},
): { nodes: FlowNode[]; bands: FlowBand[] } => {
  const links = resolveLinks(names, flows)
  const nodes: PlacedNode[] = names.map((_node, i) => ({ column: 0, value: 0, middle: -i, height: 0, incoming: [], outgoing: [] }))

  for (const [i, { from, to }] of links.entries()) {
    nodes[from]!.outgoing.push(i)
    nodes[to]!.incoming.push(i)
  }

  const sum = (own: readonly number[]): number => own.reduce((total, link) => total + links[link]!.value, 0)
  const last = findColumns(nodes, links)

  for (const node of nodes) {
    node.value = Math.max(sum(node.incoming), sum(node.outgoing))
    // What goes no further ends on the right
    if (node.outgoing.length === 0 && node.incoming.length > 0) node.column = last
  }

  const columns = Array.from({ length: last + 1 }, (_empty, column) => nodes.filter(node => node.column === column))
  const mostNodes = Math.max(...columns.map(column => column.length))
  const usedGap = Math.min(gap, MOST_GAPS / Math.max(1, mostNodes - 1))
  const scale = Math.min(...columns.map(column => (1 - usedGap * (column.length - 1)) / (column.reduce((total, { value }) => total + value, 0) || 1)))

  for (const node of nodes) node.height = node.value * scale

  for (const column of columns) {
    // In the order given, from the top
    const room = column.reduce((total, { height }) => total + height + usedGap, -usedGap)
    let edge = 0.5 + room / 2

    for (const node of column) {
      node.middle = edge - node.height / 2
      edge -= node.height + usedGap
    }
  }

  relax(columns, nodes, { links, gap: usedGap })
  const readLeft = (column: number): number => (last === 0 ? 0 : (column / last) * (1 - nodeWidth))
  const starts = stackEnds(nodes, { links, scale, side: 'outgoing' })
  const ends = stackEnds(nodes, { links, scale, side: 'incoming' })

  return {
    nodes: nodes.map(({ column, value, middle, height }) => ({
      left: readLeft(column),
      right: readLeft(column) + nodeWidth,
      bottom: middle - height / 2,
      top: middle + height / 2,
      value,
      column,
    })),
    bands: links.map(({ from, to, value }, i) => ({
      from,
      to,
      value,
      left: readLeft(nodes[from]!.column) + nodeWidth,
      right: readLeft(nodes[to]!.column),
      start: starts[i]!,
      end: ends[i]!,
      thickness: value * scale,
    })),
  }
}
