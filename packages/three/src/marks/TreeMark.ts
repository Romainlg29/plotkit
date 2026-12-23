import { layoutTree, type ListedNode, listNodes, type TreeNode, type TreePlace } from '@plotkit/core'

import { BarMark } from './BarMark.js'
import { BoxLabelMark } from './BoxLabelMark.js'
import { CompositeMark } from './CompositeMark.js'
import type { MarkExtent, MarkOptions, PlotPlace } from './Mark.js'
import { readNodeColors } from './nodeColors.js'
import { type SegmentData, SegmentMark } from './SegmentMark.js'
import { readList, type ReadableParts } from './readableParts.js'

/** The options of a `TreeMark`. */
export interface TreeMarkOptions extends MarkOptions {
  /** The root. A line break in a name starts a second line. Read once: pass another object after a change. */
  data: TreeNode
  /** Where the children of a node are. Default: `'down'`. */
  direction?: 'down' | 'right'
  /** The colour of the root, where it has none. Default: a grey. */
  rootFill?: string
  /** A colour for each child of the root, which those under it take too unless they have their own. Default: `categoryColors`. */
  fills?: readonly string[]
  /** The size of a box, where 1 is from one to the next: across, and along the generations. Default: 0.88 and 0.5. */
  boxSize?: readonly [across: number, along: number]
  /** In pixels. Default: 6. */
  cornerRadius?: number
  /** The colour of the lines. Default: the plot's ink, faint. */
  stroke?: string
  /** The width of the lines, in pixels. Default: 1.5. */
  strokeWidth?: number
  /** The size of the text, in pixels. Default: 12. */
  textSize?: number
}

/** Lines between places across and along, before they are turned to the direction of the tree. */
type Elbow = readonly [fromAcross: number, fromAlong: number, toAcross: number, toAlong: number]

/** From under each parent to a bar over its children, and from there to each of them. */
const listElbows = (nodes: readonly ListedNode[], places: readonly TreePlace[], half: number): Elbow[] =>
  nodes.flatMap(({ children }, i): Elbow[] => {
    if (children.length === 0) return []

    const { across, depth } = places[i]!
    const turn = depth + 0.5
    const ends = children.map(child => places[child]!.across)

    return [
      [across, depth + half, across, turn],
      ...(ends.length > 1 ? [[ends[0]!, turn, ends.at(-1)!, turn] as const] : []),
      ...ends.map(end => [end, turn, end, depth + 1 - half] as const),
    ]
  })

/**
 * Who comes under whom, as boxes and lines: an organisation, a family, the parts of a machine. One leaf is one value wide and one
 * generation one value high, so a large tree is one to pan and zoom.
 *
 * @example
 * ```ts
 * import { Plot, TreeMark } from '@plotkit/three'
 * const data = { name: 'Ada\nDirector', children: [{ name: 'Grace\nEngineering' }, { name: 'Alan\nResearch' }] }
 * const plot = new Plot({ margin: 8 })
 * plot.add(new TreeMark({ data }))
 * ```
 */
export class TreeMark extends CompositeMark<TreeMarkOptions> {
  protected readonly lines = new SegmentMark({ data: { x: [], y: [] } })
  protected readonly boxes = new BarMark({ data: { x: [], y: [] }, roundedCorners: 'all' })
  protected readonly names = new BoxLabelMark({ boxes: [] })
  protected listed: { data: TreeNode; nodes: readonly ListedNode[]; places: readonly TreePlace[] } | null = null

  constructor(options: TreeMarkOptions) {
    super(options)
    this.compose(this.lines, this.boxes, this.names)
  }

  /** The nodes of the tree, by the numbers the plot's `hit` gives. */
  get nodes(): readonly ListedNode[] {
    return this.readLayout().nodes
  }

  override readExtent(): MarkExtent | null {
    return { ...this.boxes.readExtent(), xPadding: 0, yPadding: 0 }
  }

  override findPart({ x, y }: PlotPlace): number | null {
    const [halfWidth, halfHeight] = this.readHalves()
    const index = this.readLayout().places.findIndex(place => {
      const [middleX, middleY] = this.turn(place.across, place.depth)

      return Math.abs(x - middleX) <= halfWidth && Math.abs(y - middleY) <= halfHeight
    })

    return index === -1 ? null : index
  }

  /** The names alone: the boxes of a chart of people have no value. */
  override readParts(): ReadableParts {
    const { nodes, places } = this.readLayout()

    return readList(nodes.length, index => {
      const [x, y] = this.turn(places[index]!.across, places[index]!.depth)

      return { x, y, name: nodes[index]!.node.name.replaceAll('\n', ', '), values: [] }
    })
  }

  protected readLayout(): NonNullable<typeof this.listed> {
    const { data } = this.options

    if (this.listed?.data !== data) this.listed = { data, nodes: listNodes(data), places: layoutTree(data) }

    return this.listed
  }

  /** Half the width and the height of a box. */
  protected readHalves(): readonly [width: number, height: number] {
    const { boxSize: [across, along] = [0.88, 0.5], direction } = this.options

    return direction === 'right' ? [along / 2, across / 2] : [across / 2, along / 2]
  }

  /** The x and y of a place in the tree: the first is at the top, or on the left. */
  protected turn(across: number, along: number): readonly [x: number, y: number] {
    return this.options.direction === 'right' ? [along, -across] : [across, -along]
  }

  protected override optionsChanged(): void {
    const { rootFill, fills, cornerRadius = 6, stroke, strokeWidth = 1.5, textSize = 12, direction } = this.options
    const { nodes, places } = this.readLayout()
    const [halfWidth, halfHeight] = this.readHalves()
    const colors = readNodeColors(nodes, fills, rootFill)
    const middles = places.map(({ across, depth }) => this.turn(across, depth))

    this.lines.setOptions({
      data: this.createLines(listElbows(nodes, places, direction === 'right' ? halfWidth : halfHeight)),
      ...({ stroke } as { stroke?: string }),
      width: strokeWidth,
      opacity: stroke === undefined ? 0.35 : 1,
    })
    this.boxes.setOptions({
      data: { x: middles.map(([x]) => x), y: middles.map(([, y]) => y + halfHeight) },
      base: middles.map(([, y]) => y - halfHeight),
      barWidth: halfWidth * 2,
      fills: colors,
      cornerRadius,
    })
    this.names.setOptions({
      size: textSize,
      boxes: middles.map(([x, y], i) => ({
        lines: nodes[i]!.node.name.split('\n'),
        left: x - halfWidth,
        right: x + halfWidth,
        bottom: y - halfHeight,
        top: y + halfHeight,
        background: colors[i],
      })),
    })
  }

  protected createLines(elbows: readonly Elbow[]): SegmentData {
    const starts = elbows.map(([across, along]) => this.turn(across, along))
    const ends = elbows.map(([, , across, along]) => this.turn(across, along))

    return { x: starts.map(([x]) => x), y: starts.map(([, y]) => y), toX: ends.map(([x]) => x), toY: ends.map(([, y]) => y) }
  }
}
