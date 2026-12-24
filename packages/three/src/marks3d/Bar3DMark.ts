import { GridData, type NumberList, type PointData, PointSeries, toPointSeries } from '@plotkit/core'

import type { MarkExtent, MarkOptions, Subscribable } from '../marks/Mark.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from '../marks/markColors.js'
import { readBar3DMaterial } from '../materials/bar3DMaterial.js'
import { InstanceBuffers, type InstanceShape } from '../nodes/InstanceBuffers.js'
import { applyFrame3D, PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import { hasOwnColors, type SampleColorOptions, SampleColorWriter, readColorScale } from './heightColors.js'
import { Mark3D, type MarkHit } from './Mark3D.js'
import { PointPositions } from './PointPositions.js'
import { clipRay } from './surfaceHit.js'
import { type ReadableParts, readPoints } from '../marks/readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `Bar3DMark`. */
export interface Bar3DMarkOptions extends MarkOptions, SampleColorOptions, MovingMarkOptions {
  /**
   * Where each bar stands and how high it goes: `{ x, y, z }`, `[x, y, z]` triples, or a `PointSeries`. A `GridData` puts a bar at
   * each column and row, numbered from 0 as names on an axis are. A NaN leaves its bar out.
   */
  data: PointData | GridData
  /** The height bars start at. Default: 0. */
  base?: number
  /** How wide a bar is, along x and y when they differ. Default: 0.8. */
  barWidth?: number | readonly [x: number, y: number]
  /** Any CSS colour. Default: the plot's ink. */
  fill?: string
  /** Default: 1. */
  opacity?: number
}

const createCube = (): InstanceShape => {
  const positions: number[] = []
  const normals: number[] = []
  const triangles: number[] = []

  for (let axis = 0; axis < 3; axis++) {
    for (const side of [-1, 1]) {
      const first = positions.length / 3

      for (const [across, up] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const corner = [0, 0, 0]
        const normal = [0, 0, 0]

        corner[axis] = side
        corner[(axis + 1) % 3] = across
        corner[(axis + 2) % 3] = up
        normal[axis] = side
        positions.push(...corner)
        normals.push(...normal)
      }

      triangles.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
  }

  return { positions, normals, triangles }
}

/** The cells of a grid as points at their column and row. */
const listCells = (grid: GridData): PointSeries => {
  const count = grid.columns * grid.rows

  return new PointSeries({
    x: Float32Array.from({ length: count }, (_value, i) => i % grid.columns),
    y: Float32Array.from({ length: count }, (_value, i) => Math.floor(i / grid.columns)),
    z: Float32Array.from({ length: count }, (_value, i) => grid.getValue(i % grid.columns, Math.floor(i / grid.columns))),
  })
}

const WHITE = [1, 1, 1, 1] as const

/**
 * Bars that stand on the floor of a 3D plot, at names or at values.
 *
 * @example
 * ```ts
 * import { GridData, viridis } from '@plotkit/core'
 * import { Axes3DMark, Bar3DMark, Plot3D } from '@plotkit/three'
 * const plot = new Plot3D({ x: ['Mon', 'Tue', 'Wed'], y: ['North', 'South'] })
 * const data = new GridData({ columns: 3, rows: 2, values: [3, 5, 2, 4, 1, 6] })
 * plot.add(new Axes3DMark({ z: 'Orders' }), new Bar3DMark({ data, ramp: viridis }))
 * ```
 */
export class Bar3DMark extends Mark3D<Bar3DMarkOptions> {
  protected readonly buffers = new InstanceBuffers(
    [
      { name: 'bar', kind: 'vec4' },
      { name: 'color', kind: 'color' },
    ],
    createCube(),
  )

  protected readonly mesh = new PlotMesh3D(this.buffers.geometry, readBar3DMaterial(true))
  protected readonly positions = new PointPositions()
  protected readonly colors = new SampleColorWriter()
  protected cells: { grid: GridData; version: number; appendedRows: number; series: PointSeries } | null = null
  protected writtenBase: number | undefined

  constructor(options: Bar3DMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<Bar3DMarkOptions> {
    return { data: 'points' }
  }

  protected override readEntry(name: keyof Bar3DMarkOptions): number | NumberList | null {
    return name === 'data' ? (this.options.base ?? 0) : null
  }

  /** The bars drawn, as points at their tops. */
  get series(): PointSeries {
    const { data } = this.options

    if (!(data instanceof GridData)) return toPointSeries(data)

    const { cells } = this

    if (cells?.grid === data && cells.version === data.version && cells.appendedRows === data.appendedRows) return cells.series

    const series = listCells(data)

    this.cells = { grid: data, version: data.version, appendedRows: data.appendedRows, series }

    return series
  }

  override get swatch(): MarkSwatch {
    const { ramp, fill } = this.options

    return { shape: 'box', color: ramp === undefined ? fill : createRampSwatch(ramp) }
  }

  override get colorScale(): MarkColorScale | null {
    return readColorScale(this.options, this.series)
  }

  override readExtent(): MarkExtent {
    const { series, options, halfWidths } = this
    const { base = 0 } = options
    const [x, y, z] = (['x', 'y', 'z'] as const).map(axis => series.readRange(axis))

    return {
      x: x ? [x[0] - halfWidths[0], x[1] + halfWidths[0]] : null,
      y: y ? [y[0] - halfWidths[1], y[1] + halfWidths[1]] : null,
      z: z ? [Math.min(base, z[0]), Math.max(base, z[1])] : null,
      yPadding: 0,
    }
  }

  override findHit(xPixels: number, yPixels: number, { x, y, z, space }: PlotFrame3D): MarkHit | null {
    const { series, halfWidths } = this
    const { base = 0 } = this.options
    const ray = space.castRay(xPixels, yPixels)
    let nearest: { slot: number; fraction: number } | null = null

    for (let slot = 0; slot < series.length; slot++) {
      const [left, right] = [x.toFraction(series.x[slot]! - halfWidths[0]), x.toFraction(series.x[slot]! + halfWidths[0])]
      const [front, back] = [y.toFraction(series.y[slot]! - halfWidths[1]), y.toFraction(series.y[slot]! + halfWidths[1])]
      const [low, high] = [z.toFraction(base), z.toFraction(series.z[slot]!)]
      const crossing = clipRay(
        ray,
        [Math.max(0, Math.min(left, right)), Math.max(0, Math.min(front, back)), Math.max(0, Math.min(low, high))],
        [Math.min(1, Math.max(left, right)), Math.min(1, Math.max(front, back)), Math.min(1, Math.max(low, high))],
      )

      if (crossing !== null && !Number.isNaN(high) && (nearest === null || crossing[0] < nearest.fraction)) nearest = { slot, fraction: crossing[0] }
    }

    if (nearest === null) return null

    const { slot, fraction } = nearest
    const [placeX, placeY, placeZ] = [0, 1, 2].map(axis => ray.near[axis]! + (ray.far[axis]! - ray.near[axis]!) * fraction) as [number, number, number]
    const first = series.getSlot(series.firstIndex)

    return {
      x: series.x[slot]!,
      y: series.y[slot]!,
      z: series.z[slot]!,
      index: slot >= first ? slot - first : slot - first + series.length,
      depth: space.project(placeX, placeY, placeZ)[2],
    }
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  protected get halfWidths(): readonly [x: number, y: number] {
    const { barWidth = 0.8 } = this.options

    return typeof barWidth === 'number' ? [barWidth / 2, barWidth / 2] : [barWidth[0] / 2, barWidth[1] / 2]
  }

  override readParts(): ReadableParts {
    return readPoints(this.series)
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    const { data } = this.options

    return [data instanceof GridData ? data : toPointSeries(data)]
  }

  protected override draw(frame: PlotFrame3D): void {
    const { options, mesh, positions, halfWidths } = this
    const { fill = frame.ink, opacity = 1 } = options
    const [red, green, blue, alpha] = hasOwnColors(options) ? WHITE : frame.readColor(fill)

    this.writeChanges(frame)
    const [originX, originY] = positions.origin

    mesh.material = readBar3DMaterial(opacity * alpha >= 1)
    applyFrame3D(mesh, frame, { originX, originY })
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.style.set(halfWidths[0], halfWidths[1], 0, 0)
  }

  protected writeChanges(frame: PlotFrame3D): void {
    const { buffers, series, positions, options, colors, mesh } = this
    const { base = 0 } = options
    const isReplaced = buffers.reserve(series.capacity ?? series.length)
    const changed = positions.update(series, frame)
    const range = isReplaced || changed !== null || base !== this.writtenBase ? { from: series.firstIndex, to: series.endIndex } : null

    mesh.geometry = buffers.geometry
    mesh.visible = series.length > 0
    if (range !== null) {
      this.writeBars(frame, base)
      this.writtenBase = base
      buffers.commit(series.length, ['bar'])
    }

    if (colors.write(buffers.colors('color'), series, { options, range, readColor: frame.readColor }) !== null) buffers.commit(series.length, ['color'])
  }

  /** Bars are few, and their heights are drawn as they are: only x and y need an origin. */
  protected writeBars({ x, y, z }: PlotFrame3D, base: number): void {
    const { series, positions } = this
    const target = this.buffers.floats('bar')
    const [originX, originY] = positions.origin
    const start = z.scale.forward(base)
    // A logarithmic scale has no place for 0: its bars stand on the floor
    const foot = Number.isFinite(start) ? start : Math.min(z.startPosition, z.endPosition)

    for (let slot = 0; slot < series.length; slot++) {
      const top = z.scale.forward(series.z[slot]!)

      target[slot * 4] = x.scale.forward(series.x[slot]!) - originX
      target[slot * 4 + 1] = y.scale.forward(series.y[slot]!) - originY
      target[slot * 4 + 2] = foot
      target[slot * 4 + 3] = Number.isFinite(top) ? top : foot
    }
  }
}
