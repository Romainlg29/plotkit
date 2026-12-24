import type { VolumeData } from '@plotkit/core'
import { ClampToEdgeWrapping, Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RGFormat } from 'three'

/** Steps between the lowest and the highest value: as many as a 16-bit number near 1 tells apart. */
const STEPS = 4095

let halves: Uint16Array | null = null

/** The 16-bit form of each step from 0 to 1. */
const readHalves = (): Uint16Array => (halves ??= Uint16Array.from({ length: STEPS + 1 }, (_empty, i) => DataUtils.toHalfFloat(i / STEPS)))

/**
 * The values of a volume on the GPU: as parts of their range, and a 1 beside each or a 0 for a hole. In 16 bits, as not every device blends
 * between 32-bit ones.
 *
 * @internal
 */
export class VolumeTexture {
  readonly texture: Data3DTexture
  readonly data: VolumeData
  protected readonly cells: Uint16Array<ArrayBuffer>
  protected version = -1

  constructor(data: VolumeData) {
    this.data = data
    this.cells = new Uint16Array(data.values.length * 2)
    this.texture = new Data3DTexture(this.cells, data.columns, data.rows, data.layers)
    this.texture.format = RGFormat
    this.texture.type = HalfFloatType
    this.texture.minFilter = LinearFilter
    this.texture.magFilter = LinearFilter
    this.texture.wrapS = ClampToEdgeWrapping
    this.texture.wrapT = ClampToEdgeWrapping
    this.texture.wrapR = ClampToEdgeWrapping
    this.texture.unpackAlignment = 4
  }

  /** Has every value sent again when they may have changed. */
  refresh(): void {
    if (this.version === this.data.version) return

    const [low, high] = this.data.readRange() ?? [0, 1]

    this.version = this.data.version
    this.write(low, STEPS / (high - low || 1))
    this.texture.needsUpdate = true
  }

  dispose(): void {
    this.texture.dispose()
  }

  /** @hot */
  protected write(low: number, scale: number): void {
    const { cells } = this
    const { values } = this.data
    const table = readHalves()
    const full = table[STEPS]!

    for (let i = 0; i < values.length; i++) {
      const value = values[i]!
      const isHole = Number.isNaN(value)

      cells[i * 2] = isHole ? 0 : table[((value - low) * scale + 0.5) | 0]!
      cells[i * 2 + 1] = isHole ? 0 : full
    }
  }
}
