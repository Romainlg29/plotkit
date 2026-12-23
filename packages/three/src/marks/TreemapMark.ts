import { layoutTreemap, type ListedNode, listNodes, type Tile, type TreeNode } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { BarMark } from './BarMark.js'
import { BoxLabelMark, type LabelBox } from './BoxLabelMark.js'
import { CompositeMark } from './CompositeMark.js'
import type { MarkExtent, MarkOptions, PlotPlace } from './Mark.js'
import { readNodeColors } from './nodeColors.js'
import { readNodes, type ReadableParts } from './readableParts.js'

/** The options of a `TreemapMark`. */
export interface TreemapMarkOptions extends MarkOptions {
  /** The root, which is the whole plot. Read once: pass another object after a change. */
  data: TreeNode
  /** A colour for each child of the root, which those in it take too unless they have their own. Default: `categoryColors`. */
  fills?: readonly string[]
  /** Room between two tiles, in pixels. Default: 2. */
  gap?: number
  /** In pixels. Default: 3. */
  cornerRadius?: number
  /** Room for the name of a group above what is in it, in pixels; 0 leaves the names of groups out. Default: 22. */
  titleHeight?: number
  /** Whether tiles say their names, where they fit. Default: true. */
  labels?: boolean
  /** What a tile says under its name. Default: nothing. */
  format?: (value: number) => string
  /** The size of the text, in pixels. Default: 12. */
  textSize?: number
}

const GROUP_OPACITY = 0.22
/** Kept under every tile, so that a treemap of one has a size. */
const WHOLE: MarkExtent = { x: [0, 1], y: [0, 1], yPadding: 0 }

/** Tiles as the bars that draw them. */
const createBars = (tiles: readonly Tile[]) => ({
  data: { x: tiles.map(({ left, right }) => (left + right) / 2), y: tiles.map(({ top }) => top) },
  barWidth: tiles.map(({ left, right }) => right - left),
  base: tiles.map(({ bottom }) => bottom),
})

/**
 * Parts of a whole as tiles in tiles, whose areas are their values: disk space, budgets, markets. Zoom into it to read the small
 * ones. Both axes run from 0 to 1.
 *
 * @example
 * ```ts
 * import { Plot, TreemapMark } from '@plotkit/three'
 * const data = { name: 'Disk', children: [{ name: 'Photos', value: 60 }, { name: 'Music', value: 25 }, { name: 'Mail', value: 15 }] }
 * const plot = new Plot({ margin: 0 })
 * plot.add(new TreemapMark({ data, format: value => `${value} GB` }))
 * ```
 */
export class TreemapMark extends CompositeMark<TreemapMarkOptions> {
  protected readonly groups = new BarMark({ data: { x: [], y: [] }, roundedCorners: 'all', opacity: GROUP_OPACITY })
  protected readonly leaves = new BarMark({ data: { x: [], y: [] }, roundedCorners: 'all' })
  protected readonly titles = new BoxLabelMark({ boxes: [], place: 'topLeft', weight: 600 })
  protected readonly names = new BoxLabelMark({ boxes: [], place: 'topLeft' })
  protected listed: { data: TreeNode; nodes: readonly ListedNode[] } | null = null
  /** One per node, in values. */
  protected tiles: readonly Tile[] = []
  protected laidOutFor: { width: number; height: number } | null = null

  constructor(options: TreemapMarkOptions) {
    super(options)
    this.compose(this.groups, this.leaves, this.titles, this.names)
  }

  /** The nodes of the tree, by the numbers the plot's `hit` gives. */
  get nodes(): readonly ListedNode[] {
    const { data } = this.options

    if (this.listed?.data !== data) this.listed = { data, nodes: listNodes(data) }

    return this.listed.nodes
  }

  override readExtent(): MarkExtent {
    return WHOLE
  }

  override findPart({ x, y }: PlotPlace): number | null {
    // Those within others come after them
    const index = this.tiles.findLastIndex(({ left, right, top, bottom }) => x >= left && x < right && y >= bottom && y < top)

    return index > 0 ? index : null
  }

  override readParts(): ReadableParts {
    const place = (index: number): readonly [number, number] | null => {
      const tile = this.tiles[index]

      // In the title of a group, whose middle is a tile of its own
      return index === 0 || tile === undefined || !(tile.right > tile.left)
        ? null
        : [(tile.left + tile.right) / 2, this.nodes[index]!.children.length > 0 ? tile.top - 1e-3 : (tile.top + tile.bottom) / 2]
    }

    return readNodes(this.nodes, place, this.options.format)
  }

  override update(frame: PlotFrame): void {
    const [width, height] = [frame.right - frame.left, frame.bottom - frame.top]

    // Tiles are as square as they can be in the shape the plot has now
    if (this.laidOutFor?.width !== width || this.laidOutFor.height !== height) this.layOut(width, height)

    super.update(frame)
  }

  protected override optionsChanged(): void {
    const { cornerRadius = 3, textSize = 12 } = this.options

    this.laidOutFor = null
    this.groups.setOptions({ cornerRadius })
    this.leaves.setOptions({ cornerRadius })
    this.titles.setOptions({ size: textSize })
    this.names.setOptions({ size: textSize })
  }

  protected layOut(width: number, height: number): void {
    const { data, fills, gap = 2, titleHeight = 22 } = this.options
    const { nodes } = this
    const colors = readNodeColors(nodes, fills)
    const placed = layoutTreemap(data, { width, height, gap, header: titleHeight })
    const tiles = placed.map(({ left, top, right, bottom }) => ({
      left: left / width,
      right: right / width,
      top: 1 - top / height,
      bottom: 1 - bottom / height,
    }))
    const isDrawn = (index: number): boolean => index > 0 && tiles[index]!.right > tiles[index]!.left && tiles[index]!.top > tiles[index]!.bottom
    const drawn = nodes.map((_node, i) => i).filter(i => isDrawn(i))
    const groups = drawn.filter(i => nodes[i]!.children.length > 0)
    const leaves = drawn.filter(i => nodes[i]!.children.length === 0)

    this.tiles = tiles
    this.laidOutFor = { width, height }
    this.groups.setOptions({ ...createBars(groups.map(i => tiles[i]!)), fills: groups.map(i => colors[i]!) })
    this.leaves.setOptions({ ...createBars(leaves.map(i => tiles[i]!)), fills: leaves.map(i => colors[i]!) })
    this.titles.setOptions({ boxes: groups.filter(i => hasTitle(i, { nodes, placed, titleHeight })).map(i => this.createTitle(i, titleHeight / height)) })
    this.names.setOptions({ boxes: this.options.labels === false ? [] : leaves.map(i => this.createName(i, colors[i]!)) })
  }

  protected createTitle(index: number, height: number): LabelBox {
    const { node, value } = this.nodes[index]!
    const { format } = this.options
    const tile = this.tiles[index]!

    return { ...tile, bottom: tile.top - height, short: node.name, lines: [format === undefined ? node.name : `${node.name}  ${format(value)}`] }
  }

  protected createName(index: number, background: string): LabelBox {
    const { node, value } = this.nodes[index]!
    const { format } = this.options

    return { ...this.tiles[index]!, lines: format === undefined ? [node.name] : [node.name, format(value)], background }
  }
}

/** Whether the layout left room above what is in a group. */
const hasTitle = (index: number, { nodes, placed, titleHeight }: { nodes: readonly ListedNode[]; placed: readonly Tile[]; titleHeight: number }): boolean =>
  titleHeight > 0 &&
  Math.min(
    ...nodes[index]!.children.map(child => placed[child]!)
      .filter(({ right, left }) => right > left)
      .map(({ top }) => top),
  ) >=
    placed[index]!.top + titleHeight - 1
