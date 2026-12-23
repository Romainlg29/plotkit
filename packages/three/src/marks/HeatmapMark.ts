import { createRampTable, viridis, type ColorRamp, type Domain, type GridData } from '@plotkit/core'
import { Box2, DataTexture, FloatType, NearestFilter, RedFormat, RGBAFormat, UnsignedByteType, Vector2 } from 'three'
import type { Renderer } from 'three/webgpu'

import { createHeatmapMaterial, type HeatmapMaterial } from '../materials/heatmapMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame } from '../PlotFrame.js'
import { Mark, type MarkExtent, type Subscribable, type ViewedMarkOptions } from './Mark.js'

/** The options of a `HeatmapMark`. */
export interface HeatmapMarkOptions extends ViewedMarkOptions {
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
  protected readonly rampTexture = createTexture(new Uint8Array(256 * 4), 256, 'color')
  protected writtenRamp: ColorRamp | null = null
  protected texture: DataTexture
  protected program: HeatmapMaterial
  protected readonly mesh: PlotMesh
  protected textureData: GridData
  protected textureVersion: number
  protected sentRows: number
  protected rowTexture: DataTexture | null = null

  constructor(options: HeatmapMarkOptions) {
    super(options)
    const { data } = options

    this.texture = createTexture(data.values, data.columns, 'value')
    this.program = createHeatmapMaterial(this.texture, this.rampTexture)
    this.textureData = data
    this.textureVersion = data.version
    this.sentRows = data.appendedRows
    this.mesh = new PlotMesh(this.buffers.geometry, this.program.material)
    this.buffers.commit(1)
    this.add(this.mesh)
    // Rows are sent when the renderer that owns the texture is known
    this.mesh.onBeforeRender = renderer => this.sendRows(renderer as unknown as Renderer)
  }

  protected get xRange(): Domain {
    return this.options.xRange ?? [0, this.options.data.columns]
  }

  protected get yRange(): Domain {
    return this.options.yRange ?? [0, this.options.data.rows]
  }

  override readExtent(): MarkExtent {
    return { x: this.xRange, y: this.yRange, yPadding: 0 }
  }

  override update(frame: PlotFrame): void {
    const { data, ramp = viridis, interpolation = 'nearest', opacity = 1, x = frame.x, y = frame.y } = this.options
    const { xRange, yRange } = this
    const valueRange = this.options.valueRange ?? data.readRange() ?? [0, 1]

    if (data !== this.textureData) this.replaceTexture(data)
    else if (data.version !== this.textureVersion) {
      this.textureVersion = data.version
      this.sentRows = data.appendedRows
      this.texture.needsUpdate = true
    }

    if (ramp !== this.writtenRamp) {
      this.rampTexture.image.data!.set(createRampTable(ramp))
      this.rampTexture.needsUpdate = true
      this.writtenRamp = ramp
    }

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
    this.texture.dispose()
    this.rampTexture.dispose()
    this.rowTexture?.dispose()
    this.program.material.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.data, this.options.x, this.options.y]
  }

  protected replaceTexture(data: GridData): void {
    this.texture.dispose()
    this.program.material.dispose()
    this.rowTexture?.dispose()
    this.rowTexture = null
    this.texture = createTexture(data.values, data.columns, 'value')
    this.program = createHeatmapMaterial(this.texture, this.rampTexture)
    this.mesh.material = this.program.material
    this.textureData = data
    this.textureVersion = data.version
    this.sentRows = data.appendedRows
  }

  /** Copies the rows appended since the last frame, or everything when they are most of it. */
  protected sendRows(renderer: Renderer): void {
    const data = this.textureData
    const pending = data.appendedRows - this.sentRows

    if (pending === 0) return

    if (pending > data.rows / 4) this.texture.needsUpdate = true
    else {
      this.rowTexture ??= createTexture(new Float32Array(data.columns), data.columns, 'value')
      renderer.initTexture(this.texture)
      for (let row = this.sentRows; row < data.appendedRows; row++) this.sendRow(renderer, this.rowTexture, row % data.rows)
    }

    this.sentRows = data.appendedRows
  }

  protected sendRow(renderer: Renderer, rowTexture: DataTexture, row: number): void {
    const { columns, values } = this.textureData

    ;(rowTexture.image.data as Float32Array).set(values.subarray(row * columns, (row + 1) * columns))
    rowTexture.needsUpdate = true
    renderer.initTexture(rowTexture)
    renderer.copyTextureToTexture(rowTexture, this.texture, new Box2(new Vector2(0, 0), new Vector2(columns, 1)), new Vector2(0, row))
  }
}

const createTexture = (data: Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>, width: number, content: 'value' | 'color'): DataTexture => {
  const height = data.length / width / (content === 'color' ? 4 : 1)
  const texture = new DataTexture(data, width, height, content === 'color' ? RGBAFormat : RedFormat, content === 'color' ? UnsignedByteType : FloatType)

  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.needsUpdate = true

  return texture
}
