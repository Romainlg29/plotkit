import type { AxisView, NumberList, Scale } from '@plotkit/core'
import { BufferAttribute, BufferGeometry, Vector2 } from 'three'

import { readShapeMaterial } from '../materials/polygonMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import { addTriangles, createTriangleGeometry, createTriangleLists } from '../nodes/triangulate.js'
import type { ColorReader, PlotFrame } from '../PlotFrame.js'
import { Mark, type MarkExtent, type PlotPlace, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { type SampleColors, writeColors } from './pointColors.js'
import { StrokeMesh } from './StrokeMesh.js'

/** A shape: one polygon or several, each an outline and then its holes, as x and y one after the other. */
export type Shape = readonly (readonly NumberList[])[]

/** The options of a `ShapeMark`. */
export interface ShapeMarkOptions extends ViewedMarkOptions {
  /** Read once: pass another array after a change. `projectRegions` makes them from GeoJSON. */
  shapes: readonly Shape[]
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** A colour per shape, in place of `fill`. */
  fills?: SampleColors
  /** Default: 1. */
  opacity?: number
  /** The colour of the outlines. Default: none. */
  stroke?: string
  /** In pixels, whatever the zoom. Default: 1. */
  strokeWidth?: number
}

/** What shapes were written for. */
interface WrittenShapes {
  readonly shapes: readonly Shape[]
  readonly xScale: Scale
  readonly yScale: Scale
}

/** The rectangle around a shape, in values. */
interface Bounds {
  left: number
  right: number
  bottom: number
  top: number
}

const measureBounds = (shape: Shape): Bounds => {
  const bounds = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity }

  for (const [outline = []] of shape) {
    for (let i = 0; i + 1 < outline.length; i += 2) {
      bounds.left = Math.min(bounds.left, outline[i]!)
      bounds.right = Math.max(bounds.right, outline[i]!)
      bounds.bottom = Math.min(bounds.bottom, outline[i + 1]!)
      bounds.top = Math.max(bounds.top, outline[i + 1]!)
    }
  }

  return bounds
}

/** How many edges of a ring a line from the point to the right crosses: an odd number from inside. */
const countCrossings = (ring: NumberList, x: number, y: number): number => {
  let crossings = 0
  let before = ring.length - 2

  for (let i = 0; i + 1 < ring.length; i += 2) {
    const [fromX, fromY, toX, toY] = [ring[before]!, ring[before + 1]!, ring[i]!, ring[i + 1]!]

    if (fromY > y !== toY > y && x < fromX + ((y - fromY) / (toY - fromY)) * (toX - fromX)) crossings++

    before = i
  }

  return crossings
}

/**
 * Filled shapes, with holes and in many parts, in one draw: the countries of a map, the ribbons of a flow. A plot with
 * `aspect: 1` keeps a map from being stretched.
 *
 * @example
 * ```ts
 * import { Plot, ShapeMark } from '@plotkit/three'
 * const square = [0, 0, 4, 0, 4, 4, 0, 4]
 * const hole = [1, 1, 3, 1, 3, 3, 1, 3]
 * const triangle = [5, 0, 9, 0, 7, 4]
 * const plot = new Plot({ aspect: 1 })
 * plot.add(new ShapeMark({ shapes: [[[square, hole]], [[triangle]]], fills: ['#257de0', '#f47230'] }))
 * ```
 */
export class ShapeMark extends Mark<ShapeMarkOptions> {
  protected readonly mesh = new PlotMesh(new BufferGeometry(), readShapeMaterial())
  protected readonly outlines = new StrokeMesh()
  protected written: WrittenShapes | null = null
  protected colored: { fills: SampleColors | undefined; readColor: ColorReader } | null = null
  /** How many corners the triangles of each shape have. */
  protected cornerCounts: number[] = []
  protected bounds: { shapes: readonly Shape[]; list: Bounds[] } | null = null
  protected readonly origin = new Vector2()

  constructor(options: ShapeMarkOptions) {
    super(options)
    this.add(this.mesh, this.outlines)
  }

  override readExtent(): MarkExtent | null {
    const list = this.readBounds()
    const [left, right] = [Math.min(...list.map(bounds => bounds.left)), Math.max(...list.map(bounds => bounds.right))]
    const [bottom, top] = [Math.min(...list.map(bounds => bounds.bottom)), Math.max(...list.map(bounds => bounds.top))]

    return left <= right && bottom <= top ? { x: [left, right], y: [bottom, top], yPadding: 0 } : null
  }

  override findPart({ x, y }: PlotPlace): number | null {
    const { shapes } = this.options
    const list = this.readBounds()

    for (let i = shapes.length - 1; i >= 0; i--) {
      const { left, right, bottom, top } = list[i]!

      if (x < left || x > right || y < bottom || y > top) continue

      if (shapes[i]!.flat().reduce((crossings, ring) => crossings + countCrossings(ring, x, y), 0) % 2 === 1) return i
    }

    return null
  }

  override update(frame: PlotFrame): void {
    const { xView: x = frame.x, yView: y = frame.y, fill = frame.ink, fills, opacity = 1, stroke, strokeWidth = 1 } = this.options
    const { mesh, outlines, origin } = this
    const [red, green, blue, alpha] = fills === undefined ? frame.readColor(fill) : ([1, 1, 1, 1] as const)

    this.writeChanges(x, y, frame.readColor)
    applyFrame(mesh, frame, { x, y, originX: origin.x, originY: origin.y })
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.x = 1 / frame.pixelRatio
    outlines.visible = stroke !== undefined && strokeWidth > 0
    if (stroke === undefined) return

    outlines.setStyle({ stroke, width: strokeWidth }, frame)
    applyFrame(outlines, frame, { x, y, originX: origin.x, originY: origin.y })
  }

  override dispose(): void {
    super.dispose()
    this.mesh.geometry.dispose()
    this.outlines.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.xView, this.options.yView]
  }

  protected readBounds(): readonly Bounds[] {
    const { shapes } = this.options

    if (this.bounds?.shapes !== shapes) this.bounds = { shapes, list: shapes.map(shape => measureBounds(shape)) }

    return this.bounds.list
  }

  protected writeChanges(x: AxisView, y: AxisView, readColor: ColorReader): void {
    const { shapes, fills } = this.options
    const { written, colored } = this
    const isStale = written?.shapes !== shapes || written.xScale !== x.scale || written.yScale !== y.scale

    if (isStale) this.writeShapes(x, y)

    if (isStale || colored?.fills !== fills || colored?.readColor !== readColor) this.writeFills(readColor)
  }

  protected writeShapes(x: AxisView, y: AxisView): void {
    const { shapes } = this.options
    const lists = createTriangleLists()
    const lines: number[] = []
    const first = shapes.find(shape => (shape[0]?.[0]?.length ?? 0) > 1)?.[0]?.[0]

    this.written = { shapes, xScale: x.scale, yScale: y.scale }
    this.origin.set(first === undefined ? 0 : x.scale.forward(first[0]!), first === undefined ? 0 : y.scale.forward(first[1]!))
    this.cornerCounts = shapes.map(shape => {
      let count = 0

      for (const polygon of shape) {
        const rings = polygon.map(ring => this.readRing(ring, x.scale, y.scale))

        for (const ring of rings) addOutline(lines, ring)

        count += addTriangles(lists, rings)
      }

      return count
    })

    const corners = lists.positions.length / 3

    this.mesh.geometry.dispose()
    this.mesh.geometry = createTriangleGeometry(lists).setAttribute('color', new BufferAttribute(new Uint8Array(corners * 4), 4, true))
    this.mesh.visible = corners > 0
    this.outlines.writeLine(new Float32Array(lines), lines.length / 2)
  }

  /** The corners of a ring as positions less the origin, without the last one of a ring that names its first again. */
  protected readRing(ring: NumberList, xScale: Scale, yScale: Scale): Vector2[] {
    const last = ring.length - 1
    const isClosed = last > 1 && ring[0] === ring[last - 1] && ring[1] === ring[last]

    return Array.from(
      { length: Math.floor(ring.length / 2) - (isClosed ? 1 : 0) },
      (_empty, i) => new Vector2(xScale.forward(ring[i * 2]!) - this.origin.x, yScale.forward(ring[i * 2 + 1]!) - this.origin.y),
    )
  }

  protected writeFills(readColor: ColorReader): void {
    const { fills } = this.options
    const { cornerCounts } = this
    const attribute = this.mesh.geometry.getAttribute('color')
    const target = attribute.array as Uint8Array
    const colors = new Uint8Array(cornerCounts.length * 4)
    let corner = 0

    this.colored = { fills, readColor }
    writeColors(colors, fills, { count: cornerCounts.length, first: 0 }, readColor)
    for (const [i, count] of cornerCounts.entries()) {
      const color = colors.subarray(i * 4, i * 4 + 4)

      for (let k = 0; k < count; k++) target.set(color, (corner + k) * 4)

      corner += count
    }

    attribute.needsUpdate = true
  }
}

/** Adds a ring as a line that ends where it starts, and a gap after it. */
const addOutline = (lines: number[], ring: readonly Vector2[]): void => {
  if (ring.length < 2) return

  for (const { x, y } of ring) lines.push(x, y)

  lines.push(ring[0]!.x, ring[0]!.y, Number.NaN, Number.NaN)
}
