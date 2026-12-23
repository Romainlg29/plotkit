import { type NodeLink, resolveLinks } from './links.js'

/** The options of `layoutNetwork`. */
export interface NetworkLayoutOptions {
  /** How many steps the nodes take to settle. Fewer is faster and less tidy. Default: 300. */
  readonly steps?: number
}

const DEFAULT_STEPS = 300
const REPULSION = 1
const LINK_LENGTH = 1.6
const GRAVITY = 0.02
/** A far group of nodes this small, next to how far it is, pushes as one. */
const FAR = 0.81
const DEEPEST = 24
/** Turns between two places on a spiral, which never line up. */
const GOLDEN_ANGLE = 2.399963

/** A square of the plane, and what the nodes in it weigh together. */
interface Cell {
  x: number
  y: number
  count: number
  /** The one node in it, or -1 when there are several. */
  node: number
  children: (Cell | null)[] | null
}

const createCell = (node: number, x: number, y: number): Cell => ({ x, y, count: 1, node, children: null })

/** Which quarter of a square a node is in. */
const findQuarter = (x: number, y: number, centerX: number, centerY: number): number => (x >= centerX ? 1 : 0) + (y >= centerY ? 2 : 0)

/** Adds a node to a cell around the middle, splitting it as long as two nodes share it. */
const insert = (root: Cell, node: number, { x, y, size: rootSize }: { x: Float64Array; y: Float64Array; size: number }): void => {
  const [nodeX, nodeY] = [x[node]!, y[node]!]
  let [size, centerX, centerY] = [rootSize, 0, 0]
  let cell = root

  for (let depth = 0; ; depth++) {
    const resident = cell.node

    cell.x = (cell.x * cell.count + nodeX) / (cell.count + 1)
    cell.y = (cell.y * cell.count + nodeY) / (cell.count + 1)
    cell.count++
    if (depth === DEEPEST) return

    if (cell.children === null) {
      cell.children = [null, null, null, null]
      cell.children[findQuarter(x[resident]!, y[resident]!, centerX, centerY)] = createCell(resident, x[resident]!, y[resident]!)
      cell.node = -1
    }

    const quarter = findQuarter(nodeX, nodeY, centerX, centerY)
    const next = cell.children[quarter]!

    if (next === null) {
      cell.children[quarter] = createCell(node, nodeX, nodeY)

      return
    }

    size /= 2
    centerX += quarter % 2 === 1 ? size : -size
    centerY += quarter > 1 ? size : -size
    cell = next
  }
}

const buildCells = (x: Float64Array, y: Float64Array): { root: Cell; size: number } => {
  let furthest = 1

  for (let i = 0; i < x.length; i++) furthest = Math.max(furthest, Math.abs(x[i]!), Math.abs(y[i]!))

  const root = createCell(0, x[0]!, y[0]!)

  for (let i = 1; i < x.length; i++) insert(root, i, { x, y, size: furthest })

  return { root, size: furthest * 2 }
}

/** Pushes a node away from all the others, taking far ones together. */
const repel = (
  node: number,
  { root, size }: { root: Cell; size: number },
  state: { x: Float64Array; y: Float64Array; forceX: Float64Array; forceY: Float64Array },
): void => {
  const { x, y, forceX, forceY } = state
  const cells = [root]
  const sizes = [size]

  while (cells.length > 0) {
    const cell = cells.pop()!
    const width = sizes.pop()!

    if (cell.node === node) continue

    const [across, up] = [x[node]! - cell.x, y[node]! - cell.y]
    const distance = across * across + up * up + 1e-3

    if (cell.children === null || width * width < distance * FAR) {
      const push = (REPULSION * cell.count) / distance

      forceX[node] = forceX[node]! + across * push
      forceY[node] = forceY[node]! + up * push
      continue
    }

    for (const child of cell.children) {
      if (child === null) continue

      cells.push(child)
      sizes.push(width / 2)
    }
  }
}

/** Scales places evenly into a square from 0 to 1, around its middle. */
const fitSquare = (x: Float64Array, y: Float64Array): { x: Float64Array; y: Float64Array } => {
  const [lowX, highX, lowY, highY] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]
  const span = Math.max(highX - lowX, highY - lowY) || 1

  return { x: x.map(value => 0.5 + (value - (lowX + highX) / 2) / span), y: y.map(value => 0.5 + (value - (lowY + highY) / 2) / span) }
}

/**
 * Places the nodes of a network so that linked ones are close and the others apart, in a square from 0 to 1. The same input always
 * gives the same picture. It takes a while for thousands of nodes: call it once and keep what it gives.
 *
 * @example
 * ```ts
 * import { layoutNetwork } from '@plotkit/core'
 * const { x, y } = layoutNetwork([{ name: 'a' }, { name: 'b' }, { name: 'c' }], [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }])
 * ```
 */
export const layoutNetwork = (
  nodes: readonly { readonly name: string }[],
  links: readonly NodeLink[],
  { steps = DEFAULT_STEPS }: NetworkLayoutOptions = {},
): { x: Float64Array; y: Float64Array } => {
  const count = nodes.length
  const resolved = resolveLinks(nodes, links).filter(({ from, to }) => from !== to)
  const degrees = new Float64Array(count)
  const x = Float64Array.from({ length: count }, (_empty, i) => Math.sqrt(i + 0.5) * Math.cos(i * GOLDEN_ANGLE))
  const y = Float64Array.from({ length: count }, (_empty, i) => Math.sqrt(i + 0.5) * Math.sin(i * GOLDEN_ANGLE))

  if (count === 0) return { x, y }

  for (const { from, to } of resolved) {
    degrees[from]!++
    degrees[to]!++
  }

  for (let step = 0; step < steps; step++) {
    const [forceX, forceY] = [new Float64Array(count), new Float64Array(count)]
    const cells = buildCells(x, y)
    // Large moves first, then ever smaller ones
    const furthest = 2 * (1 - step / steps) ** 1.5 + 0.01

    for (let node = 0; node < count; node++) repel(node, cells, { x, y, forceX, forceY })

    for (const { from, to } of resolved) {
      const [across, up] = [x[to]! - x[from]!, y[to]! - y[from]!]
      const distance = Math.sqrt(across * across + up * up) + 1e-6
      // A hub is pulled by many: each pulls less
      const pull = (distance - LINK_LENGTH) / distance / Math.sqrt(Math.min(degrees[from]!, degrees[to]!))

      forceX[from] = forceX[from]! + across * pull
      forceY[from] = forceY[from]! + up * pull
      forceX[to] = forceX[to]! - across * pull
      forceY[to] = forceY[to]! - up * pull
    }

    for (let node = 0; node < count; node++) {
      const [across, up] = [forceX[node]! * 0.5 - x[node]! * GRAVITY, forceY[node]! * 0.5 - y[node]! * GRAVITY]
      const length = Math.sqrt(across * across + up * up)
      const part = length > furthest ? furthest / length : 1

      x[node] = x[node]! + across * part
      y[node] = y[node]! + up * part
    }
  }

  return fitSquare(x, y)
}
