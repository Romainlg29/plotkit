import { type ColorRamp, createRampTable, type GridData } from '@plotkit/core'
import { Box2, DataTexture, FloatType, NearestFilter, RedFormat, RGBAFormat, UnsignedByteType, Vector2 } from 'three'
import type { Renderer } from 'three/webgpu'

const createTexture = (data: Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>, width: number, content: 'value' | 'color'): DataTexture => {
  const height = data.length / width / (content === 'color' ? 4 : 1)
  const texture = new DataTexture(data, width, height, content === 'color' ? RGBAFormat : RedFormat, content === 'color' ? UnsignedByteType : FloatType)

  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.needsUpdate = true

  return texture
}

/**
 * The values of a grid on the GPU. Rows appended to the grid are sent alone.
 *
 * @internal
 */
export class GridTexture {
  readonly texture: DataTexture
  data: GridData
  protected version: number
  protected sentRows: number
  protected rowTexture: DataTexture | null = null

  constructor(data: GridData) {
    this.data = data
    this.texture = createTexture(data.values, data.columns, 'value')
    this.version = data.version
    this.sentRows = data.appendedRows
  }

  /** Shows another grid of the same size in the same texture, which keeps the pipeline. Returns false for one of another size. */
  replace(data: GridData): boolean {
    const { columns, rows } = this.data

    if (data === this.data) return true

    if (data.columns !== columns || data.rows !== rows) return false

    this.data = data
    this.texture.image = { data: data.values, width: columns, height: rows }
    this.texture.needsUpdate = true
    this.version = data.version
    this.sentRows = data.appendedRows

    return true
  }

  /** Has every value sent again when they may all have changed. */
  refresh(): void {
    const { data } = this

    if (data.version === this.version) return

    this.version = data.version
    this.sentRows = data.appendedRows
    this.texture.needsUpdate = true
  }

  /** Copies the rows appended since the last frame, or everything when they are most of it. Call it once the renderer is known. */
  sendRows(renderer: Renderer): void {
    const { data } = this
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

  dispose(): void {
    this.texture.dispose()
    this.rowTexture?.dispose()
  }

  protected sendRow(renderer: Renderer, rowTexture: DataTexture, row: number): void {
    const { columns, values } = this.data

    ;(rowTexture.image.data as Float32Array).set(values.subarray(row * columns, (row + 1) * columns))
    rowTexture.needsUpdate = true
    renderer.initTexture(rowTexture)
    renderer.copyTextureToTexture(rowTexture, this.texture, new Box2(new Vector2(0, 0), new Vector2(columns, 1)), new Vector2(0, row))
  }
}

/**
 * The colours of a ramp on the GPU.
 *
 * @internal
 */
export class RampTexture {
  readonly texture = createTexture(new Uint8Array(256 * 4), 256, 'color')
  protected ramp: ColorRamp | null = null

  write(ramp: ColorRamp): void {
    if (ramp === this.ramp) return

    this.writeTable(createRampTable(ramp))
    this.ramp = ramp
  }

  /** Colours worked out elsewhere: 256 of them, four bytes each. */
  writeTable(table: Uint8Array): void {
    this.texture.image.data!.set(table)
    this.texture.needsUpdate = true
  }

  dispose(): void {
    this.texture.dispose()
  }
}
