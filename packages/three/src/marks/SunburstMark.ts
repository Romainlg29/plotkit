import { layoutSpans, type ListedNode, listNodes, type TreeNode, type TreeSpan } from '@plotkit/core'

import type { ColorReader, PlotFrame } from '../PlotFrame.js'
import { chooseInk, cutText, measureText } from '../text/fitText.js'
import { type PlacedText, TextMesh } from '../text/TextMesh.js'
import { BarMark } from './BarMark.js'
import { CompositeMark } from './CompositeMark.js'
import { placeValue } from './framePosition.js'
import type { MarkExtent, MarkOptions, PlotPlace } from './Mark.js'
import { readNodeColors } from './nodeColors.js'
import { readNodes, type ReadableParts } from './readableParts.js'

/** The options of a `SunburstMark`. */
export interface SunburstMarkOptions extends MarkOptions {
  /** The root, which is the middle and is not drawn. Read once: pass another object after a change. */
  data: TreeNode
  /** A colour for each child of the root, which those under it take too, fainter, unless they have their own. Default: `categoryColors`. */
  fills?: readonly string[]
  /** Room between two parts, in pixels. Default: 2. */
  gap?: number
  /** In pixels. Default: 3. */
  cornerRadius?: number
  /** Whether parts say their names, where they fit. Default: true. */
  labels?: boolean
  /** The size of the text, in pixels. Default: 11. */
  textSize?: number
}

/** How much fainter each generation is than the one before. */
const FADE = 0.78
/** Between a text and the edges of its part, in pixels. */
const PADDING = 3
const LINE_HEIGHT = 1.25

/** The size of a part on screen, and the way it faces. */
interface PartRoom {
  /** Along the ring, and across it. */
  readonly along: number
  readonly across: number
  readonly angle: number
}

/** Upside down is as good as upright for a line, not for a text. */
const turnUpright = (angle: number): number => {
  const turned = Math.atan2(Math.sin(angle), Math.cos(angle))

  return Math.abs(turned) > Math.PI / 2 + 1e-6 ? turned + Math.PI : turned
}

/**
 * A tree as rings, each generation around the one before: x goes once around, from 0 to 1, and y out from the middle, one per
 * generation. In a plot without a projection, the same mark draws an icicle, generations on top of each other.
 *
 * @example
 * ```ts
 * import { Plot, SunburstMark } from '@plotkit/three'
 * const data = { name: 'Year', children: [{ name: 'Home', children: [{ name: 'Rent', value: 12 }, { name: 'Power', value: 2 }] }, { name: 'Food', value: 6 }] }
 * const plot = new Plot({ projection: { innerRadius: 0.2 }, interactive: false })
 * plot.add(new SunburstMark({ data }))
 * ```
 */
export class SunburstMark extends CompositeMark<SunburstMarkOptions> {
  protected readonly bars = new BarMark({ data: { x: [], y: [] }, roundedCorners: 'all' })
  protected readonly texts = new TextMesh()
  protected listed: { data: TreeNode; nodes: readonly ListedNode[]; spans: readonly TreeSpan[] } | null = null
  protected coloredFor: ColorReader | null = null
  protected colors: readonly string[] = []

  constructor(options: SunburstMarkOptions) {
    super(options)
    this.compose(this.bars)
    this.add(this.texts)
  }

  /** The nodes of the tree, by the numbers the plot's `hit` gives. */
  get nodes(): readonly ListedNode[] {
    return this.readLayout().nodes
  }

  override readExtent(): MarkExtent {
    return { x: [0, 1], y: [0, Math.max(1, ...this.nodes.map(({ depth }) => depth))], yPadding: 0 }
  }

  override findPart({ x, y }: PlotPlace): number | null {
    const index = this.readLayout().spans.findIndex(({ start, end, depth }) => depth > 0 && x >= start && x < end && y >= depth - 1 && y < depth)

    return index === -1 ? null : index
  }

  override readParts(): ReadableParts {
    const { nodes, spans } = this.readLayout()

    return readNodes(nodes, index => (index === 0 ? null : [(spans[index]!.start + spans[index]!.end) / 2, spans[index]!.depth - 0.5]))
  }

  override update(frame: PlotFrame): void {
    if (this.coloredFor !== frame.readColor) this.writeColors(frame.readColor)

    super.update(frame)
    this.texts.write(this.options.labels === false ? [] : this.nodes.flatMap((_node, i) => (i === 0 ? [] : this.placeName(i, frame))), frame)
  }

  override dispose(): void {
    super.dispose()
    this.texts.dispose()
  }

  protected readLayout(): NonNullable<typeof this.listed> {
    const { data } = this.options

    if (this.listed?.data !== data) this.listed = { data, nodes: listNodes(data), spans: layoutSpans(data) }

    return this.listed
  }

  protected override optionsChanged(): void {
    const { gap = 2, cornerRadius = 3 } = this.options
    const spans = this.readLayout().spans.slice(1)

    this.coloredFor = null
    this.bars.setOptions({
      data: { x: spans.map(({ start, end }) => (start + end) / 2), y: spans.map(({ depth }) => depth) },
      barWidth: spans.map(({ start, end }) => end - start),
      base: spans.map(({ depth }) => depth - 1),
      gap,
      cornerRadius,
    })
  }

  protected writeColors(readColor: ColorReader): void {
    const { nodes } = this
    const bytes = new Uint8Array((nodes.length - 1) * 4)

    this.coloredFor = readColor
    this.colors = readNodeColors(nodes, this.options.fills)
    for (const [i, { depth, node }] of nodes.entries()) {
      if (i === 0) continue

      const [red, green, blue, alpha] = readColor(this.colors[i]!)

      bytes.set([red * 255, green * 255, blue * 255, alpha * 255 * (node.color === undefined ? FADE ** (depth - 1) : 1)], (i - 1) * 4)
    }

    this.bars.setOptions({ fills: bytes })
  }

  protected placeName(index: number, frame: PlotFrame): PlacedText[] {
    const { textSize: size = 11 } = this.options
    const { nodes, spans } = this.readLayout()
    const { node, depth } = nodes[index]!
    const { start, end } = spans[index]!
    const { along, across, angle } = measurePart({ start, end, depth }, frame)
    const measure = (text: string): number => measureText(text, { size }, frame)
    const line = size * LINE_HEIGHT
    const isAlong = measure(node.name) <= along - 2 * PADDING && across >= line
    // Too narrow to be written along the ring: across it, from the middle outwards
    const isAcross = !isAlong && frame.polar !== null && along >= line
    const [x, y] = placeValue(frame, (start + end) / 2, depth - 0.5)
    const isInside = x >= frame.left && x <= frame.right && y >= frame.top && y <= frame.bottom

    if (!isInside || (!isAcross && across < line)) return []

    const text = cutText(node.name, (isAcross ? across : along) - 2 * PADDING, measure)

    return text === '' ? [] : [{ text, x, y, size, color: this.readInk(index, frame), angleDegrees: (readTextAngle(angle, isAcross, frame) * 180) / Math.PI }]
  }

  /** On a faint part the plot's own ink reads best. */
  protected readInk(index: number, frame: PlotFrame): string {
    const { node, depth } = this.nodes[index]!

    return depth === 1 || node.color !== undefined ? chooseInk(frame.readColor(this.colors[index]!)) : frame.ink
  }
}

const readTextAngle = (angle: number, isAcross: boolean, { polar }: PlotFrame): number =>
  polar === null ? 0 : turnUpright(isAcross ? angle : angle + Math.PI / 2)

const measurePart = ({ start, end, depth }: TreeSpan, frame: PlotFrame): PartRoom => {
  const [startFraction, endFraction] = [frame.x.toFraction(start), frame.x.toFraction(end)]
  const [inner, outer] = [frame.y.toFraction(depth - 1), frame.y.toFraction(depth)]
  const { polar } = frame

  if (polar === null) {
    return { along: (endFraction - startFraction) * (frame.right - frame.left), across: (outer - inner) * (frame.bottom - frame.top), angle: 0 }
  }

  const thickness = polar.outerRadius - polar.innerRadius
  const radius = polar.innerRadius + ((inner + outer) / 2) * thickness
  const turn = Math.abs((endFraction - startFraction) * polar.sweepRadians)
  const across = (outer - inner) * thickness

  return {
    // A straight text in a bent part: no longer than the chord under its lower edge
    along: 2 * Math.max(0, radius - across / 4) * Math.sin(Math.min(turn, Math.PI) / 2),
    across,
    angle: polar.startRadians + ((startFraction + endFraction) / 2) * polar.sweepRadians,
  }
}
