import { type AxisView, linearScale, type Scale, type VectorData } from '@plotkit/core'

import { readArrowMaterial } from '../materials/arrowMaterial.js'
import { applyFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { ColorReader, PlotFrame } from '../PlotFrame.js'
import { applyArrowStyle, type ArrowOptions } from './arrowOptions.js'
import { type SampleColors, writeColors } from './pointColors.js'

/** How arrows are drawn. */
interface ArrowLook {
  readonly options: ArrowOptions
  /** In pixels. */
  readonly length: number
  readonly width: number
  readonly largest: number
  readonly isHeadOnly?: boolean
}

/**
 * How many positions a unit of value is long at a value.
 *
 * @internal
 */
export const readSlope = (scale: Scale, value: number): number => {
  if (scale === linearScale) return 1

  const step = Math.abs(value) * 1e-4 || 1e-4

  return (scale.forward(value + step) - scale.forward(value - step)) / (2 * step)
}

/**
 * Arrows in one draw. They follow the axes, so they point the way a line through them goes, at any zoom.
 *
 * @internal
 */
export class ArrowMesh extends PlotMesh {
  protected readonly buffers: InstanceBuffers
  protected originX = 0
  protected originY = 0

  constructor() {
    const buffers = new InstanceBuffers([
      { name: 'center', kind: 'vec2' },
      { name: 'direction', kind: 'vec2' },
      { name: 'magnitude', kind: 'float' },
      { name: 'color', kind: 'color' },
    ])

    super(buffers.geometry, readArrowMaterial())
    this.buffers = buffers
  }

  write({ x, y, alongX, alongY }: VectorData, scales: { readonly x: Scale; readonly y: Scale }): void {
    const count = x.length

    this.buffers.reserve(count)
    this.geometry = this.buffers.geometry
    const centers = this.buffers.floats('center')
    const directions = this.buffers.floats('direction')
    const magnitudes = this.buffers.floats('magnitude')
    const first = [scales.x.forward(x[0] ?? 0), scales.y.forward(y[0] ?? 0)] as const

    this.originX = Number.isFinite(first[0]) ? first[0] : 0
    this.originY = Number.isFinite(first[1]) ? first[1] : 0
    for (let i = 0; i < count; i++) {
      const [across, up] = [scales.x.forward(x[i]!), scales.y.forward(y[i]!)]
      const magnitude = Math.hypot(alongX[i]!, alongY[i]!)
      // Shaders make no promise about NaN, so an arrow without a place gets no length instead
      const isShown = magnitude > 0 && Number.isFinite(across + up + magnitude)

      centers[i * 2] = isShown ? across - this.originX : 0
      centers[i * 2 + 1] = isShown ? up - this.originY : 0
      directions[i * 2] = isShown ? (alongX[i]! / magnitude) * readSlope(scales.x, x[i]!) : 0
      directions[i * 2 + 1] = isShown ? (alongY[i]! / magnitude) * readSlope(scales.y, y[i]!) : 0
      magnitudes[i] = isShown ? magnitude : 0
    }

    this.buffers.commit(count)
    this.visible = count > 0
  }

  writeColors(fills: SampleColors | undefined, readColor: ColorReader): void {
    const count = this.geometry.instanceCount

    writeColors(this.buffers.colors('color'), fills, { count, first: 0 }, readColor)
    this.buffers.commit(count, ['color'])
  }

  /** Heads alone are as large as a shaft `width` pixels wide has. */
  draw(frame: PlotFrame, views: { readonly x: AxisView; readonly y: AxisView }, look: ArrowLook): void {
    const { options, length, width, largest, isHeadOnly = false } = look

    applyFrame(this, frame, { ...views, originX: this.originX, originY: this.originY })
    applyArrowStyle(this, options, { length, width, largest, ink: frame.ink, readColor: frame.readColor })
    this.detail.z = isHeadOnly ? 1 : 0
  }

  declare geometry: InstanceBuffers['geometry']

  override dispose(): void {
    this.buffers.dispose()
  }
}
