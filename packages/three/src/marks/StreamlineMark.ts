import { type ColorRamp, createColorScale, type Domain, type Scale, type Streamlines, traceStreamlines, type VectorField } from '@plotkit/core'

import { applyFrame } from '../nodes/applyFrame.js'
import type { PlotFrame } from '../PlotFrame.js'
import { ArrowMesh } from './ArrowMesh.js'
import { Mark, type MarkExtent, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from './markColors.js'
import { StrokeMesh, type StrokeStyle } from './StrokeMesh.js'

/** The options of a `StreamlineMark`. */
export interface StreamlineMarkOptions extends ViewedMarkOptions, StrokeStyle {
  /** The vector at each place: a function of x and y, or two grids with its parts along x and along y. */
  field: VectorField
  /** The x of the left edge and of the right one, as for a heatmap. */
  xRange: Domain
  /** The y of the bottom edge and of the top one. */
  yRange: Domain
  /** About how many lines fit side by side along each axis. Default: 25. */
  density?: number
  /** Whether a head on each line shows which way it goes. Default: true. */
  arrows?: boolean
  /** Colours the lines by how strong the field is, in place of `stroke`. */
  ramp?: ColorRamp
  /** The strengths of the ramp's first and last colours. Default: the weakest and strongest on the lines. */
  valueRange?: Domain
}

/** Steps of a ramp along the lines: each is a draw of its own. */
const COLOR_STEPS = 16
/** The size of a head, as the width of a shaft it would go with: a little more than the line. */
const HEAD_WIDTH = { factor: 0.9, least: 1.3 } as const

/** Lines traced for a field, and what they were traced from. */
interface TracedLines extends Streamlines {
  readonly field: VectorField
  readonly versions: string
  readonly range: Domain
}

const readVersions = (field: VectorField): string =>
  typeof field === 'function' ? '' : [field.alongX, field.alongY].map(({ version, appendedRows }) => `${version},${appendedRows}`).join()

const findRange = (values: Float64Array): Domain => {
  let [low, high] = [Infinity, -Infinity]

  for (const value of values) {
    if (value < low) low = value

    if (value > high) high = value
  }

  return low <= high ? [low, high] : [0, 1]
}

/** The middle point of each line, where its head goes, and the way the line goes there. */
const findHeads = ({ x, y }: Streamlines): { x: number[]; y: number[]; alongX: number[]; alongY: number[]; points: number[] } => {
  const heads = { x: [] as number[], y: [] as number[], alongX: [] as number[], alongY: [] as number[], points: [] as number[] }
  let start = 0

  for (let end = 0; end < x.length; end++) {
    if (!Number.isNaN(x[end]!)) continue

    const middle = Math.min(end - 1, (start + end) >> 1)
    const before = middle - 1

    if (before >= start) {
      heads.x.push(x[middle]!)
      heads.y.push(y[middle]!)
      heads.alongX.push(x[middle]! - x[before]!)
      heads.alongY.push(y[middle]! - y[before]!)
      heads.points.push(middle)
    }

    start = end + 1
  }

  return heads
}

/**
 * Lines that follow a vector field, evenly spaced, with a head on each: how a wind or a current flows. Change `dashOffset` over time and
 * the dashes run with it. Lines are traced once and again when the field changes, which takes some tens of milliseconds.
 *
 * @example
 * ```ts
 * import { AxesMark, Plot, StreamlineMark } from '@plotkit/three'
 * const plot = new Plot({ aspect: 1 })
 * plot.add(new AxesMark(), new StreamlineMark({ field: (x, y) => [y, Math.sin(x)], xRange: [-6, 6], yRange: [-3, 3], stroke: '#257de0' }))
 * ```
 */
export class StreamlineMark extends Mark<StreamlineMarkOptions> {
  /** One for each step of the ramp, or one for all. */
  protected strokes: { readonly mesh: StrokeMesh; readonly color: string | undefined }[] = []
  protected readonly heads = new ArrowMesh()
  protected traced: TracedLines | null = null
  protected written: readonly unknown[] = []
  protected originX = 0
  protected originY = 0

  constructor(options: StreamlineMarkOptions) {
    super(options)
    this.add(this.heads)
  }

  override get swatch(): MarkSwatch {
    const { ramp, stroke } = this.options

    return { shape: 'line', color: ramp === undefined ? stroke : createRampSwatch(ramp) }
  }

  override get colorScale(): MarkColorScale | null {
    const { ramp } = this.options

    return ramp === undefined ? null : { ramp, range: this.readValueRange() }
  }

  override readExtent(): MarkExtent {
    return { x: this.options.xRange, y: this.options.yRange, yPadding: 0 }
  }

  override update(frame: PlotFrame): void {
    const { options, heads } = this
    const { xView: x = frame.x, yView: y = frame.y, width = 1.5, arrows = true, stroke, opacity } = options

    this.writeChanges(x.scale, y.scale, frame)
    for (const { mesh, color } of this.strokes) {
      mesh.setStyle(color === undefined ? options : { ...options, stroke: color }, frame)
      applyFrame(mesh, frame, { x, y, originX: this.originX, originY: this.originY })
      if (options.dash !== undefined) mesh.writeDistances()
    }

    heads.visible = arrows
    heads.draw(
      frame,
      { x, y },
      {
        options: {
          pivot: 'middle',
          lengths: 'equal',
          // Written one by one, over white
          ...(options.ramp !== undefined ? { fill: '#ffffff' } : stroke !== undefined && { fill: stroke }),
          ...(opacity !== undefined && { opacity }),
        },
        length: 1,
        width: Math.max(HEAD_WIDTH.least, width * HEAD_WIDTH.factor),
        largest: 1,
        isHeadOnly: true,
      },
    )
  }

  override dispose(): void {
    super.dispose()
    this.clearStrokes()
    this.heads.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    const { field, xView, yView } = this.options

    return typeof field === 'function' ? [xView, yView] : [field.alongX, field.alongY, xView, yView]
  }

  protected override optionsChanged(): void {
    this.written = []
  }

  protected readValueRange(): Domain {
    return this.options.valueRange ?? this.trace().range
  }

  protected trace(): TracedLines {
    const { field, xRange, yRange, density } = this.options
    const versions = [readVersions(field), ...xRange, ...yRange, density].join()

    if (this.traced?.field !== field || this.traced.versions !== versions) {
      const lines = traceStreamlines(field, { xRange, yRange, ...(density !== undefined && { density }) })

      this.traced = { ...lines, field, versions, range: findRange(lines.magnitudes) }
    }

    return this.traced
  }

  protected clearStrokes(): void {
    for (const { mesh } of this.strokes) {
      this.remove(mesh)
      mesh.dispose()
    }

    this.strokes = []
  }

  protected writeChanges(xScale: Scale, yScale: Scale, { readColor }: PlotFrame): void {
    const lines = this.trace()
    const { ramp } = this.options
    const sources = [lines, xScale, yScale, readColor]

    if (sources.every((source, i) => source === this.written[i])) return

    this.written = sources
    this.clearStrokes()
    this.originX = xScale.forward(lines.x[0] ?? 0) || 0
    this.originY = yScale.forward(lines.y[0] ?? 0) || 0
    const heads = findHeads(lines)

    this.heads.write(heads, { x: xScale, y: yScale })
    if (ramp === undefined) {
      this.addStroke(this.placePoints(xScale, yScale, null))
      this.heads.writeColors(undefined, readColor)

      return
    }

    const [low, high] = this.readValueRange()
    const readRamp = createColorScale({ domain: [low, high === low ? low + 1 : high], ramp })

    for (let step = 0; step < COLOR_STEPS; step++) {
      this.addStroke(this.placePoints(xScale, yScale, step), readRamp(low + ((step + 0.5) / COLOR_STEPS) * (high - low)))
    }

    this.heads.writeColors(
      heads.points.map(point => readRamp(lines.magnitudes[point])),
      readColor,
    )
  }

  protected addStroke(points: Float32Array, color?: string): void {
    const mesh = new StrokeMesh()

    mesh.writeLine(points, points.length / 2)
    mesh.renderOrder = this.renderOrder
    this.add(mesh)
    this.strokes.push({ mesh, color })
  }

  /** The points of every line, or the parts of them with the colour of a step. */
  protected placePoints(xScale: Scale, yScale: Scale, step: number | null): Float32Array {
    const { x, y, magnitudes } = this.trace()
    const [low, high] = this.readValueRange()
    const points = new Float32Array(x.length * 2).fill(Number.NaN)
    const readStep = (i: number): number => Math.min(COLOR_STEPS - 1, Math.max(0, Math.floor(((magnitudes[i]! - low) / (high - low || 1)) * COLOR_STEPS)))

    for (let i = 0; i < x.length; i++) {
      // A piece has the colour of its first point, so the point after a change of colour belongs to both
      if (step !== null && readStep(i) !== step && (i === 0 || readStep(i - 1) !== step)) continue

      points[i * 2] = xScale.forward(x[i]!) - this.originX
      points[i * 2 + 1] = yScale.forward(y[i]!) - this.originY
    }

    return points
  }
}
