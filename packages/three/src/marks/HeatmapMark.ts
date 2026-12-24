import { viridis, type ColorRamp, type Domain, type GridData } from '@plotkit/core'
import type { Renderer } from 'three/webgpu'

import { createHeatmapMaterial, type HeatmapMaterial } from '../materials/heatmapMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame } from '../PlotFrame.js'
import { GridTexture, RampTexture } from './GridTexture.js'
import { Mark, type MarkExtent, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from './markColors.js'
import { readCells, type ReadableParts } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `HeatmapMark`. */
export interface HeatmapMarkOptions extends ViewedMarkOptions, MovingMarkOptions {
  data: GridData
  /** The x from the left edge of the first column to the right edge of the last. Default: a unit each. */
  xRange?: Domain
  /** The y from the bottom edge of the first row to the top edge of the last. Default: a unit each. */
  yRange?: Domain
  /** The values of the ramp's first and last colours. Values outside take the nearest one. Default: the lowest and highest. */
  valueRange?: Domain
  /** Default: `viridis`. */
  ramp?: ColorRamp
  /** `'linear'` blends between cells. Default: `'nearest'`. */
  interpolation?: 'nearest' | 'linear'
  /** Default: 1. */
  opacity?: number
}

/**
 * A grid of values as colours, in a cartesian plot or around a polar one. Other colours, another range of values or another
 * view cost nothing, and a row appended to its data sends only that row to the GPU. For linear scales.
 *
 * @example
 * ```ts
 * import { GridData } from '@plotkit/core'
 * import { HeatmapMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 2], y: [0, 2] })
 * const data = new GridData({ columns: 2, rows: 2, values: [1, 2, 3, 4] })
 * plot.add(new HeatmapMark({ data, xRange: [0, 2], yRange: [0, 2], valueRange: [1, 4] }))
 * ```
 */
export class HeatmapMark extends Mark<HeatmapMarkOptions> {
  protected readonly buffers = new InstanceBuffers([])
  protected readonly ramp = new RampTexture()
  protected grid: GridTexture
  protected program: HeatmapMaterial
  protected readonly mesh: PlotMesh

  constructor(options: HeatmapMarkOptions) {
    super(options)
    this.grid = new GridTexture(options.data)
    this.program = createHeatmapMaterial(this.grid.texture, this.ramp.texture)
    this.mesh = new PlotMesh(this.buffers.geometry, this.program.material)
    this.buffers.commit(1)
    this.add(this.mesh)
    // Rows are sent when the renderer that owns the texture is known
    this.mesh.onBeforeRender = renderer => this.grid.sendRows(renderer as unknown as Renderer)
  }

  protected override get movingOptions(): MovingNames<HeatmapMarkOptions> {
    return { data: 'grid' }
  }

  protected get xRange(): Domain {
    return this.options.xRange ?? [0, this.options.data.columns]
  }

  protected get yRange(): Domain {
    return this.options.yRange ?? [0, this.options.data.rows]
  }

  override get swatch(): MarkSwatch {
    return { shape: 'box', color: createRampSwatch(this.options.ramp ?? viridis) }
  }

  override get colorScale(): MarkColorScale {
    const { data, ramp = viridis, valueRange } = this.options

    return { ramp, range: valueRange ?? data.readRange() ?? [0, 1], source: data }
  }

  override readExtent(): MarkExtent {
    return { x: this.xRange, y: this.yRange, yPadding: 0 }
  }

  override readParts(): ReadableParts {
    const { data } = this.options
    const { xRange, yRange } = this

    return readCells(
      data,
      column => xRange[0] + ((column + 0.5) / data.columns) * (xRange[1] - xRange[0]),
      row => yRange[0] + ((row + 0.5) / data.rows) * (yRange[1] - yRange[0]),
    )
  }

  override update(frame: PlotFrame): void {
    const { data, ramp = viridis, interpolation = 'nearest', opacity = 1, xView: x = frame.x, yView: y = frame.y } = this.options
    const { xRange, yRange } = this
    const valueRange = this.options.valueRange ?? data.readRange() ?? [0, 1]

    if (!this.grid.replace(data)) this.replaceGrid(data)

    this.grid.refresh()
    this.ramp.write(ramp)
    applyFrame(this.mesh, frame, { x, y, originX: xRange[0], originY: yRange[0] })
    this.mesh.style.set(data.columns / (xRange[1] - xRange[0]), 0, data.rows / (yRange[1] - yRange[0]), 0)
    this.mesh.detail.set(valueRange[0], 1 / (valueRange[1] - valueRange[0] || 1), 0, 0)
    this.mesh.paint.setW(opacity)
    this.program.grid.set(data.columns, data.rows, data.firstRow, interpolation === 'linear' ? 1 : 0)
  }

  /** The value of the cell at an x and a y; NaN when it is empty or outside. */
  readValue(x: number, y: number): number {
    const { data } = this.options
    const { xRange, yRange } = this

    return data.getValue(
      Math.floor(((x - xRange[0]) / (xRange[1] - xRange[0])) * data.columns),
      Math.floor(((y - yRange[0]) / (yRange[1] - yRange[0])) * data.rows),
    )
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
    this.grid.dispose()
    this.ramp.dispose()
    this.program.material.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.data, this.options.xView, this.options.yView]
  }

  protected replaceGrid(data: GridData): void {
    this.grid.dispose()
    this.program.material.dispose()
    this.grid = new GridTexture(data)
    this.program = createHeatmapMaterial(this.grid.texture, this.ramp.texture)
    this.mesh.material = this.program.material
  }
}
