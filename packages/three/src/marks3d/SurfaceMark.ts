import { type AxisView, type ColorRamp, type Domain, type GridData, linearTicks, logarithmicScale, viridis } from '@plotkit/core'
import { BufferAttribute, InstancedBufferGeometry } from 'three'
import type { Renderer } from 'three/webgpu'

import { GridTexture, RampTexture } from '../marks/GridTexture.js'
import type { MarkExtent, MarkOptions, Subscribable } from '../marks/Mark.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from '../marks/markColors.js'
import { createSurfaceMaterial, type SurfaceMaterial } from '../materials/surfaceMaterial.js'
import { applyFrame3D, PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import { Mark3D, type MarkHit } from './Mark3D.js'
import { findSurfaceHit } from './surfaceHit.js'
import { readCells, type ReadableParts } from '../marks/readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `SurfaceMark`. */
export interface SurfaceMarkOptions extends MarkOptions, MovingMarkOptions {
  /** The heights, on an even grid. A NaN leaves a hole. */
  data: GridData
  /** The x of the first column and of the last. Default: a unit apart, from 0. */
  xRange?: Domain
  /** The y of the first row and of the last. Default: a unit apart, from 0. */
  yRange?: Domain
  /** One colour for all of it, in place of `ramp`. */
  fill?: string
  /** Colours it by height, or by `values`. Default: `viridis`. */
  ramp?: ColorRamp
  /** The values of the ramp's first and last colours. Default: the lowest and highest. */
  valueRange?: Domain
  /** Other values to colour it by, on a grid as large as `data`. */
  values?: GridData
  /** Lines over it: along its cells, or at equal heights as on a map. Default: `'none'`. */
  lines?: 'none' | 'cells' | 'heights'
  /** About how many lines. Default: 20. */
  lineCount?: number
  /** The colour of the lines. Default: the plot's ink. */
  stroke?: string
  /** In pixels. Default: 1. */
  strokeWidth?: number
  /** How strong light and shade are, from 0 for flat colours to 1. Default: 0.8. */
  shading?: number
  /** Default: 1. */
  opacity?: number
  /** Lays it flat at this height, still coloured by its own: a map under the surface. */
  flatAt?: number
}

/** More cells than this along a side are drawn several at a time: no screen shows them one by one. */
const MOST_CELLS = 1024
/** A drawn cell about this many pixels wide looks smooth. */
const PIXELS_PER_CELL = 1.5

/** One row of cells: each corner is its column, and 0 or 1 for this row or the next. */
const createRow = (cells: number): InstancedBufferGeometry => {
  const geometry = new InstancedBufferGeometry()
  const corners = new Float32Array((cells + 1) * 6)
  const triangles = new Uint32Array(cells * 6)

  for (let column = 0; column <= cells; column++) corners.set([column, 0, 0, column, 1, 0], column * 6)

  for (let cell = 0; cell < cells; cell++) {
    const first = cell * 2

    triangles.set([first, first + 2, first + 1, first + 1, first + 2, first + 3], cell * 6)
  }

  geometry.setAttribute('position', new BufferAttribute(corners, 3))
  geometry.setIndex(new BufferAttribute(triangles, 1))

  return geometry
}

/** The step between ticks. */
const readStep = (ticks: readonly number[]): number => (ticks.length > 1 ? ticks[1]! - ticks[0]! : 1)

/**
 * A grid of heights as a surface, coloured by height. Its values live in a texture: turning it, other colours and another range
 * cost nothing, and a row appended to its data sends only that row to the GPU. For linear x and y; z may be logarithmic.
 *
 * @example
 * ```ts
 * import { GridData } from '@plotkit/core'
 * import { Axes3DMark, Plot3D, SurfaceMark } from '@plotkit/three'
 * const size = 100
 * const values = Float32Array.from({ length: size * size }, (_value, i) => Math.sin((i % size) / 12) * Math.cos(Math.floor(i / size) / 9))
 * const data = new GridData({ columns: size, rows: size, values })
 * const plot = new Plot3D().add(new Axes3DMark(), new SurfaceMark({ data, xRange: [-1, 1], yRange: [-1, 1], lines: 'cells' }))
 * ```
 */
export class SurfaceMark extends Mark3D<SurfaceMarkOptions> {
  protected readonly ramp = new RampTexture()
  protected heights: GridTexture
  protected colors: GridTexture | null = null
  protected material: SurfaceMaterial
  protected readonly mesh: PlotMesh3D

  constructor(options: SurfaceMarkOptions) {
    super(options)
    const { data, values } = options

    requireSameSize(data, values)
    this.heights = new GridTexture(data)
    this.colors = values === undefined ? null : new GridTexture(values)
    this.material = this.createMaterial()
    this.mesh = new PlotMesh3D(createRow(Math.min(data.columns - 1, MOST_CELLS)), this.material.solid)
    this.add(this.mesh)
    // Rows are sent when the renderer that owns the textures is known
    this.mesh.onBeforeRender = renderer => {
      this.heights.sendRows(renderer as unknown as Renderer)
      this.colors?.sendRows(renderer as unknown as Renderer)
    }
  }

  protected override get movingOptions(): MovingNames<SurfaceMarkOptions> {
    return { data: 'grid', values: 'grid' }
  }

  protected get xRange(): Domain {
    return this.options.xRange ?? [0, Math.max(1, this.options.data.columns - 1)]
  }

  protected get yRange(): Domain {
    return this.options.yRange ?? [0, Math.max(1, this.options.data.rows - 1)]
  }

  override get swatch(): MarkSwatch {
    const { fill, ramp = viridis } = this.options

    return { shape: 'box', color: fill ?? createRampSwatch(ramp) }
  }

  override get colorScale(): MarkColorScale | null {
    const { fill, ramp = viridis, values, data } = this.options

    return fill === undefined ? { ramp, range: this.readValueRange(), source: values ?? data } : null
  }

  override readExtent(): MarkExtent {
    const { flatAt, data } = this.options

    return { x: this.xRange, y: this.yRange, z: flatAt === undefined ? data.readRange() : null, yPadding: 0 }
  }

  override readParts(): ReadableParts {
    const { data } = this.options
    const { xRange, yRange } = this
    const place = ([start, end]: Domain, fraction: number): number => start + fraction * (end - start)

    return readCells(
      data,
      column => place(xRange, column / Math.max(1, data.columns - 1)),
      row => place(yRange, row / Math.max(1, data.rows - 1)),
    )
  }

  override findHit(xPixels: number, yPixels: number, frame: PlotFrame3D): MarkHit | null {
    const { data, flatAt } = this.options

    return findSurfaceHit({ data, xRange: this.xRange, yRange: this.yRange, flatAt }, frame.space.castRay(xPixels, yPixels), frame)
  }

  override dispose(): void {
    super.dispose()
    this.mesh.geometry.dispose()
    this.heights.dispose()
    this.colors?.dispose()
    this.ramp.dispose()
    this.material.solid.dispose()
    this.material.clear.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.data, this.options.values]
  }

  protected override draw(frame: PlotFrame3D): void {
    const { options, mesh } = this
    const { fill, opacity = 1, ramp = viridis, shading = 0.8 } = options
    const [red, green, blue, alpha] = fill === undefined ? ([1, 1, 1, 1] as const) : frame.readColor(fill)
    const [low, high] = this.readValueRange()

    this.refreshTextures()
    this.ramp.write(ramp)
    this.placeCells(frame)
    this.placeLines(frame)
    mesh.material = opacity * alpha >= 1 ? this.material.solid : this.material.clear
    mesh.paint.set(red, green, blue, alpha * opacity)
    mesh.detail.set(low, 1 / (high - low || 1), shading, 0)
  }

  protected readValueRange(): Domain {
    const { valueRange, values, data } = this.options

    return valueRange ?? (values ?? data).readRange() ?? [0, 1]
  }

  protected createMaterial(): SurfaceMaterial {
    return createSurfaceMaterial(this.heights.texture, (this.colors ?? this.heights).texture, this.ramp.texture)
  }

  protected refreshTextures(): void {
    const { data, values } = this.options

    const isKept = this.heights.replace(data) && (values === undefined ? this.colors === null : this.colors?.replace(values) === true)

    if (!isKept) {
      requireSameSize(data, values)
      if (data.columns !== this.heights.data.columns) {
        this.mesh.geometry.dispose()
        this.mesh.geometry = createRow(Math.min(data.columns - 1, MOST_CELLS))
      }

      this.heights.dispose()
      this.colors?.dispose()
      this.material.solid.dispose()
      this.material.clear.dispose()
      this.heights = new GridTexture(data)
      this.colors = values === undefined ? null : new GridTexture(values)
      this.material = this.createMaterial()
    }

    this.heights.refresh()
    this.colors?.refresh()
  }

  /** Says where columns, rows and heights go, and draws no more cells than the screen can show. */
  protected placeCells(frame: PlotFrame3D): void {
    const { mesh, xRange, yRange } = this
    const { data, fill, flatAt } = this.options
    const { grid, look, shape } = this.material.uniforms
    const { columns, rows } = data
    const { proportions, scale } = frame.space
    const readStride = (cells: number, view: AxisView, length: number): number =>
      cells / Math.min(MOST_CELLS, Math.max(1, (length * scale * view.zoom * frame.pixelRatio) / PIXELS_PER_CELL))
    const stride = Math.max(1, Math.ceil(Math.max(readStride(columns - 1, frame.x, proportions[0]), readStride(rows - 1, frame.y, proportions[1]))))
    const geometry = mesh.geometry as InstancedBufferGeometry

    applyFrame3D(mesh, frame, { originX: xRange[0], originY: yRange[0] })
    // From here on x is a column and y a row
    mesh.boxScale.x *= (xRange[1] - xRange[0]) / Math.max(1, columns - 1)
    mesh.boxScale.y *= (yRange[1] - yRange[0]) / Math.max(1, rows - 1)
    grid.set(columns, rows, stride, data.firstRow)
    look.set(fill === undefined ? 1 : 0, frame.z.scale === logarithmicScale ? 1 : 0, flatAt === undefined ? 0 : 1, frame.z.toFraction(flatAt ?? 0))
    shape.set(proportions[0], proportions[1], proportions[2], data.appendedRows % (stride * this.countCells(rows)))
    geometry.setDrawRange(0, Math.ceil((columns - 1) / stride) * 6)
    // One more for the part of a row that scrolls out
    geometry.instanceCount = Math.ceil((rows - 1) / stride) + (stride > 1 ? 1 : 0)
    mesh.visible = columns > 1 && rows > 1
  }

  /** How many cells there are between two lines. */
  protected countCells(cells: number): number {
    return Math.max(1, Math.round(cells / (this.options.lineCount ?? 20)))
  }

  protected placeLines(frame: PlotFrame3D): void {
    const { data, lines = 'none', lineCount = 20, stroke = frame.ink, strokeWidth = 1 } = this.options
    const uniforms = this.material.uniforms
    const halfWidth = (strokeWidth * frame.pixelRatio) / 2

    uniforms.lineColor.set(...frame.readColor(stroke))
    if (lines === 'none') uniforms.lines.set(0, 1, 1, halfWidth)
    else if (lines === 'cells') uniforms.lines.set(1, this.countCells(data.columns), this.countCells(data.rows), halfWidth)
    else {
      const [low, high] = (data.readRange() ?? [0, 1]).map(value => frame.z.scale.forward(value)) as [number, number]

      uniforms.lines.set(2, readStep(linearTicks(low, high, lineCount).values), 1, halfWidth)
    }
  }
}

const requireSameSize = (data: GridData, values: GridData | undefined): void => {
  if (values === undefined || (values.columns === data.columns && values.rows === data.rows)) return

  throw new Error(`SurfaceMark: values needs the ${data.columns} columns and ${data.rows} rows of data, not ${values.columns} and ${values.rows}.`)
}
