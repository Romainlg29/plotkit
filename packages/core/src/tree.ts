/** Something with parts, each of which may have parts of its own: folders, budgets, a company. */
export interface TreeNode {
  readonly name: string
  /** How much it counts for. One with children counts for what they do together. */
  readonly value?: number
  /** Any CSS colour. Default: that of its parent. */
  readonly color?: string
  readonly children?: readonly TreeNode[]
}

/** A node of a tree, with what its place in the tree says about it. */
export interface ListedNode {
  readonly node: TreeNode
  /** 0 for the root. */
  readonly depth: number
  /** The number of its parent in the list; -1 for the root. */
  readonly parent: number
  /** Which child of the root it comes from, counted from 0; -1 for the root. */
  readonly branch: number
  /** Its own value, or the sum of its children's. */
  readonly value: number
  /** The numbers of its children in the list. */
  readonly children: readonly number[]
}

/** Values below 0, and those missing, take no room. */
const readSize = (value: number | undefined): number => (value !== undefined && value > 0 ? value : 0)

/**
 * The nodes of a tree in one list, each before its children. A tree mark numbers what the pointer is on in this order, so
 * `listNodes(root)[hit.index]` is the node.
 *
 * @example
 * ```ts
 * import { listNodes } from '@plotkit/core'
 * const nodes = listNodes({ name: 'All', children: [{ name: 'A', value: 2 }, { name: 'B', value: 3 }] })
 * console.log(nodes[0]?.value, nodes[2]?.node.name) // 5, 'B'
 * ```
 */
export const listNodes = (root: TreeNode): ListedNode[] => {
  const listed: ListedNode[] = []

  const visit = (node: TreeNode, { depth, parent, branch }: Pick<ListedNode, 'depth' | 'parent' | 'branch'>): number => {
    const index = listed.length
    const parts = node.children ?? []
    const entry = { node, depth, parent, branch, value: readSize(node.value), children: [] as number[] }

    listed.push(entry)
    for (const [i, part] of parts.entries()) entry.children.push(visit(part, { depth: depth + 1, parent: index, branch: depth === 0 ? i : branch }))

    if (parts.length > 0) entry.value = entry.children.reduce((sum, child) => sum + listed[child]!.value, 0)

    return index
  }

  visit(root, { depth: 0, parent: -1, branch: -1 })

  return listed
}

/** A rectangle, from the top left. */
export interface Tile {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** The options of `layoutTreemap`. */
export interface TreemapLayoutOptions {
  readonly width: number
  readonly height: number
  /** Room between two tiles. Default: 0. */
  readonly gap?: number
  /** Room for a title at the top of a group, where it is high enough. Default: 0. */
  readonly header?: number
}

const EMPTY_TILE: Tile = { left: 0, top: 0, right: 0, bottom: 0 }
/** A group keeps this many times the height of its title for its parts, or goes without one. */
const FEWEST_HEADERS = 2.5

/** How far from square the worst tile of a row is, when the row is `side` long. */
const measureWorst = (row: readonly number[], side: number): number => {
  const total = row.reduce((sum, area) => sum + area, 0)
  const thickness = total / side

  return Math.max(...row.map(area => Math.max(thickness ** 2 / area, area / thickness ** 2)))
}

/** The areas that go in the next row: as many as make its tiles squarer. */
const pickRow = (areas: readonly number[], start: number, side: number): number[] => {
  let row = [areas[start]!]

  while (start + row.length < areas.length) {
    const longer = [...row, areas[start + row.length]!]

    if (measureWorst(longer, side) > measureWorst(row, side)) break

    row = longer
  }

  return row
}

/** Fills a rectangle with tiles as square as they can be: in rows along its shorter side, the largest first. */
const fillTile = ({ left, top, right, bottom }: Tile, values: readonly number[]): Tile[] => {
  const total = values.reduce((sum, value) => sum + value, 0)
  const tiles = values.map(() => EMPTY_TILE)
  const scale = ((right - left) * (bottom - top)) / total
  let [x, y] = [left, top]

  if (!(scale > 0)) return tiles

  const order = values.map((_value, i) => i).filter(i => values[i]! > 0)

  order.sort((first, second) => values[second]! - values[first]!)
  const areas = order.map(i => values[i]! * scale)

  for (let start = 0; start < order.length;) {
    const isUpright = right - x >= bottom - y
    const side = isUpright ? bottom - y : right - x
    const row = pickRow(areas, start, side)
    const thickness = row.reduce((sum, area) => sum + area, 0) / side
    let along = 0

    for (const [i, area] of row.entries()) {
      const length = area / thickness

      tiles[order[start + i]!] = isUpright
        ? { left: x, top: y + along, right: x + thickness, bottom: y + along + length }
        : { left: x + along, top: y, right: x + along + length, bottom: y + thickness }
      along += length
    }

    if (isUpright) x += thickness
    else y += thickness

    start += row.length
  }

  return tiles
}

const shrinkTile = ({ left, top, right, bottom }: Tile, by: number): Tile => {
  const [across, down] = [Math.min(by, (right - left) / 2), Math.min(by, (bottom - top) / 2)]

  return { left: left + across, top: top + down, right: right - across, bottom: bottom - down }
}

/**
 * Lays a tree out as nested rectangles whose areas are their values: one per node, in the order of `listNodes`.
 *
 * @example
 * ```ts
 * import { layoutTreemap } from '@plotkit/core'
 * const root = { name: 'Disk', children: [{ name: 'Photos', value: 60 }, { name: 'Music', value: 20 }] }
 * const [whole, photos] = layoutTreemap(root, { width: 400, height: 300, gap: 2 })
 * ```
 */
export const layoutTreemap = (root: TreeNode, { width, height, gap = 0, header = 0 }: TreemapLayoutOptions): Tile[] => {
  const nodes = listNodes(root)
  const tiles = nodes.map(() => EMPTY_TILE)

  tiles[0] = { left: 0, top: 0, right: width, bottom: height }
  for (const [index, { children, depth }] of nodes.entries()) {
    if (children.length === 0) continue

    const tile = depth === 0 ? shrinkTile(tiles[index]!, -gap / 2) : tiles[index]!
    const hasHeader = depth > 0 && tile.bottom - tile.top > header * FEWEST_HEADERS
    // Tiles give up half the gap on each side, so a group's own is made up for by those in it
    const inside = depth === 0 ? tile : { ...shrinkTile(tile, -gap / 2 + (header > 0 ? gap : 0)), ...(hasHeader && { top: tile.top + header }) }
    const parts = fillTile(
      inside,
      children.map(child => nodes[child]!.value),
    )

    for (const [i, child] of children.entries()) tiles[child] = shrinkTile(parts[i]!, gap / 2)
  }

  return tiles
}

/** Where a node starts and ends when its whole tree runs from 0 to 1, and how deep it is. */
export interface TreeSpan {
  readonly start: number
  readonly end: number
  readonly depth: number
}

/**
 * Lays each generation of a tree out from 0 to 1, children under their parent, for a sunburst or an icicle: one span per node, in
 * the order of `listNodes`.
 *
 * @example
 * ```ts
 * import { layoutSpans } from '@plotkit/core'
 * const spans = layoutSpans({ name: 'All', children: [{ name: 'A', value: 1 }, { name: 'B', value: 3 }] })
 * console.log(spans[2]) // { start: 0.25, end: 1, depth: 1 }
 * ```
 */
export const layoutSpans = (root: TreeNode): TreeSpan[] => {
  const nodes = listNodes(root)
  const whole = nodes[0]!.value || 1
  const starts = nodes.map(() => 0)

  for (const [index, { children }] of nodes.entries()) {
    let start = starts[index]!

    for (const child of children) {
      starts[child] = start
      start += nodes[child]!.value / whole
    }
  }

  return nodes.map(({ value, depth }, i) => ({ start: starts[i]!, end: starts[i]! + value / whole, depth }))
}

/** Where a node of a drawn tree stands: across, in leaves, and down, in generations. */
export interface TreePlace {
  readonly across: number
  readonly depth: number
}

/**
 * Places the nodes of a tree for an organisation chart: leaves side by side, one apart, and each parent over the middle of its
 * children. In the order of `listNodes`.
 *
 * @example
 * ```ts
 * import { layoutTree } from '@plotkit/core'
 * const [director] = layoutTree({ name: 'Ada', children: [{ name: 'Grace' }, { name: 'Alan' }] })
 * console.log(director) // { across: 0.5, depth: 0 }
 * ```
 */
export const layoutTree = (root: TreeNode): TreePlace[] => {
  const nodes = listNodes(root)
  const across = nodes.map(() => 0)
  let leaves = 0

  for (const [index, { children }] of nodes.entries()) if (children.length === 0) across[index] = leaves++

  // Children come after their parent, so from the end they are placed first
  for (let index = nodes.length - 1; index >= 0; index--) {
    const { children } = nodes[index]!

    if (children.length > 0) across[index] = (across[children[0]!]! + across[children.at(-1)!]!) / 2
  }

  return nodes.map(({ depth }, i) => ({ across: across[i]!, depth }))
}
