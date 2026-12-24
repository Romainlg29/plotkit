import type { AxisView, Ticks } from '@plotkit/core'

import { readTicks } from '../marks/axisTicks.js'
import type { MarkOptions } from '../marks/Mark.js'
import { applyBox } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D, PlotMargin } from '../PlotFrame.js'
import type { SpacePoint, SpaceProjection } from '../SpaceProjection.js'
import { readAtlas } from '../text/GlyphAtlas.js'
import { type PlacedText, TextMesh } from '../text/TextMesh.js'
import { isInPlot } from './isInPlot.js'
import { Mark3D } from './Mark3D.js'
import { StrokeMesh3D } from './StrokeMesh3D.js'

/** How one axis of a 3D plot is written. */
export interface Axis3DOptions {
  title?: string
  /** About how many values are marked. Default: as many as there is room for. */
  ticks?: number
  /** How to write a value. Default: as the view's scale does. */
  format?: (value: number) => string
}

/** The options of an `Axes3DMark`. */
export interface Axes3DMarkOptions extends MarkOptions {
  /** The axis to the right: its title, or its options; false for none. */
  x?: string | Axis3DOptions | false
  /** The axis away from the reader. */
  y?: string | Axis3DOptions | false
  /** The axis up. */
  z?: string | Axis3DOptions | false
  /** Lines on the walls behind the data. Default: true. */
  grid?: boolean
  /** The colour of lines and texts. Default: the plot's ink. */
  color?: string
  /** How strong the lines on the walls are. Default: 0.16. */
  gridOpacity?: number
  /** The size of the values, in pixels. Default: 11. */
  size?: number
}

type AxisName = 'x' | 'y' | 'z'

/** The walls furthest from the reader, each at 0 or 1 along its axis. */
interface Walls {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** The edge of the box that an axis is written along, and a place outwards of it. */
interface AxisEdge {
  readonly at: (fraction: number) => readonly [x: number, y: number, z: number]
  readonly outwards: readonly [x: number, y: number, z: number]
}

const AXES = ['x', 'y', 'z'] as const
const PIXELS_PER_TICK = { x: 48, y: 48, z: 34 } as const
const FRAME_OPACITY_RATIO = 2.4
const LABEL_GAP = 9
const TITLE_GAP = 8
const TITLE_RATIO = 1.1
/** An axis seen end on has no room for its values. */
const SHORTEST_AXIS = 24
/** In front of everything drawn at a depth. */
const FRONT = 0.98

const readAxis = (axis: Axes3DMarkOptions['x']): Axis3DOptions => {
  if (axis === undefined || axis === false) return {}

  return typeof axis === 'string' ? { title: axis } : axis
}

const findWalls = ({ toward }: SpaceProjection): Walls => ({ x: toward[0] > 0 ? 0 : 1, y: toward[1] > 0 ? 0 : 1, z: toward[2] >= -1e-6 ? 0 : 1 })

/** Values of the floor are written along its near edges; heights along the outermost upright one on the left. */
const findEdge = (axis: AxisName, walls: Walls, space: SpaceProjection): AxisEdge => {
  const near = { x: 1 - walls.x, y: 1 - walls.y }

  if (axis === 'x') return { at: fraction => [fraction, near.y, walls.z], outwards: [0, near.y - 0.5, 0] }

  if (axis === 'y') return { at: fraction => [near.x, fraction, walls.z], outwards: [near.x - 0.5, 0, 0] }

  const [first, second] = [
    [walls.x, near.y],
    [near.x, walls.y],
  ] as const
  const [x, y] = space.project(...first, 0.5)[0] < space.project(...second, 0.5)[0] ? first : second

  return { at: fraction => [x, y, fraction], outwards: [x - 0.5, y - 0.5, 0] }
}

/** The line, as six numbers, across a wall at a value of `axis`, along another. */
const crossWall = (walls: Walls, axis: AxisName, fraction: number, along: AxisName): number[] => {
  const [from, to] = [0, 1].map(end => AXES.map(name => (name === axis ? fraction : name === along ? end : walls[name])))

  return [...from!, ...to!]
}

/** The lines at a value of an axis, across the two walls that show it. */
const crossWalls = (walls: Walls, axis: AxisName, fraction: number): number[] =>
  AXES.filter(name => name !== axis).flatMap(along => crossWall(walls, axis, fraction, along))

/** The edges of the three walls. Two of them meet in an edge, which only the first draws. */
const listOutline = (walls: Walls): number[] =>
  AXES.flatMap(axis =>
    AXES.filter(along => along !== axis).flatMap(along => {
      const other = AXES.find(name => name !== axis && name !== along)!

      return [0, 1].filter(end => end !== walls[axis] || axis < other).flatMap(end => crossWall(walls, axis, end, along))
    }),
  )

const measureDirection = (from: SpacePoint, to: SpacePoint): readonly [x: number, y: number, length: number] => {
  const [x, y] = [to[0] - from[0], to[1] - from[1]]
  const length = Math.sqrt(x * x + y * y)

  return length < 1e-6 ? [0, 1, 0] : [x / length, y / length, length]
}

/**
 * What a 3D chart stands in: lines on the three walls behind the data, and values and a title along each axis. They change
 * sides as the plot turns, so that they never cover the data.
 *
 * @example
 * ```ts
 * import { Axes3DMark, Plot3D } from '@plotkit/three'
 * const plot = new Plot3D({ x: [0, 24], y: ['Mon', 'Tue'], z: [0, 1] })
 * plot.add(new Axes3DMark({ x: 'Hour', z: { title: 'Load', format: value => `${value * 100}%` } }))
 * ```
 */
export class Axes3DMark extends Mark3D<Axes3DMarkOptions> {
  protected readonly gridLines = new StrokeMesh3D()
  protected readonly frameLines = new StrokeMesh3D()
  protected readonly texts = new TextMesh()

  constructor(options: Axes3DMarkOptions = {}) {
    super(options)
    this.texts.matrix.makeTranslation(0, 0, FRONT)
    this.texts.matrixAutoUpdate = false
    // An export draws them first, as nothing is behind the walls
    for (const lines of [this.gridLines, this.frameLines]) lines.userData['isBackdrop'] = true

    this.add(this.gridLines, this.frameLines, this.texts)
  }

  override measure(_frame: PlotFrame3D, margin: PlotMargin): void {
    margin.left = Math.max(margin.left, 40)
    margin.right = Math.max(margin.right, 32)
    margin.top = Math.max(margin.top, 8)
    margin.bottom = Math.max(margin.bottom, 32)
  }

  override dispose(): void {
    super.dispose()
    this.gridLines.dispose()
    this.frameLines.dispose()
    this.texts.dispose()
  }

  protected override draw(frame: PlotFrame3D): void {
    const { grid = true, gridOpacity = 0.16, color = frame.ink } = this.options
    const walls = findWalls(frame.space)
    const lines: number[] = []
    const texts: PlacedText[] = []

    for (const axis of AXES) {
      if (this.options[axis] === false) continue

      const ticks = this.readAxisTicks(axis, frame)

      lines.push(...ticks.values.flatMap(value => crossWalls(walls, axis, frame[axis].toFraction(value))))
      texts.push(...this.writeAxis(axis, ticks, { walls, frame }))
    }

    for (const [mesh, ends, opacity] of [
      [this.gridLines, grid ? lines : [], gridOpacity],
      [this.frameLines, listOutline(walls), Math.min(1, gridOpacity * FRAME_OPACITY_RATIO)],
    ] as const) {
      mesh.writeSeparateLines(ends)
      mesh.setStyle({ stroke: color, width: 1, opacity }, frame, false)
      applyBox(mesh, frame)
    }

    this.texts.write(
      texts.filter(text => isInPlot(text, frame)),
      frame,
    )
  }

  /** As many as fit while the axis is seen from its side: the count does not change as the plot turns. */
  protected readAxisTicks(axis: AxisName, { space, ...frame }: PlotFrame3D): Ticks {
    const { ticks, format } = readAxis(this.options[axis])
    const view: AxisView = frame[axis]
    const length = space.scale * space.proportions[AXES.indexOf(axis)]!
    const read = readTicks(view, length, 'horizontal', ticks ?? Math.max(2, Math.round(length / PIXELS_PER_TICK[axis])))

    return format === undefined ? read : { values: read.values, format }
  }

  protected writeAxis(axis: AxisName, { values, format }: Ticks, { walls, frame }: { walls: Walls; frame: PlotFrame3D }): PlacedText[] {
    const { size = 11, color = frame.ink } = this.options
    const { title } = readAxis(this.options[axis])
    const { space } = frame
    const { at, outwards } = findEdge(axis, walls, space)
    const middle = at(0.5)
    const center = space.project(...middle)
    const [alongX, alongY, length] = measureDirection(space.project(...at(0)), space.project(...at(1)))

    if (length < SHORTEST_AXIS) return []

    const [awayX, awayY] = measureDirection(center, space.project(middle[0] + outwards[0], middle[1] + outwards[1], middle[2]))
    const atlas = readAtlas(frame.pixelRatio)
    const labels = values.map(value => {
      const text = format(value)

      return { text, fraction: frame[axis].toFraction(value), width: atlas.measure(text, frame.font, size) }
    })
    const widest = Math.max(0, ...labels.map(({ width }) => width))
    // How far a text reaches from its middle towards the axis
    const reach = (width: number, height: number): number => (Math.abs(awayX) * width + Math.abs(awayY) * height) / 2
    const stride = this.spaceLabels(labels, { length, room: Math.min((widest + 6) / Math.abs(alongX), (size * 1.4) / Math.abs(alongY)) })
    const placed: PlacedText[] = labels
      .filter((_label, i) => i % stride === 0)
      .map(({ text, fraction, width }) => {
        const [x, y] = space.project(...at(fraction))
        const distance = LABEL_GAP + reach(width, size * 0.7)

        return { text, size, color, opacity: 0.75, x: x + awayX * distance, y: y + awayY * distance }
      })

    if (title === undefined) return placed

    const distance = LABEL_GAP + 2 * reach(widest, size * 0.7) + TITLE_GAP + (size * TITLE_RATIO) / 2
    const angle = Math.atan2(alongY, alongX)
    // Never upside down
    const upright = angle > Math.PI / 2 + 0.01 ? angle - Math.PI : angle <= -Math.PI / 2 - 0.01 ? angle + Math.PI : angle

    return [
      ...placed,
      {
        text: title,
        size: size * TITLE_RATIO,
        weight: 600,
        color,
        x: center[0] + awayX * distance,
        y: center[1] + awayY * distance,
        angleDegrees: (upright * 180) / Math.PI,
      },
    ]
  }

  /** Every how many values one is written, so that none runs into the next. */
  protected spaceLabels(labels: readonly { fraction: number }[], { length, room }: { length: number; room: number }): number {
    if (labels.length < 2) return 1

    const apart = Math.abs(labels[1]!.fraction - labels[0]!.fraction) * length

    return Math.max(1, Math.ceil(room / Math.max(apart, 1e-3)))
  }
}
