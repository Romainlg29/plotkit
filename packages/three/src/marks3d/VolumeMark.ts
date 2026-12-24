import { type ColorRamp, createRampTable, type Domain, viridis, type VolumeData } from '@plotkit/core'
import { BoxGeometry } from 'three'

import { RampTexture } from '../marks/GridTexture.js'
import type { MarkExtent, MarkOptions, Subscribable } from '../marks/Mark.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from '../marks/markColors.js'
import { createVolumeMaterial, type VolumeMaterial } from '../materials/volumeMaterial.js'
import { applyBox, PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import { Mark3D, type MarkHit } from './Mark3D.js'
import { castVolumeRay, measureVolume, type PlacedVolume, placeVolume, type VolumePlacement } from './volumeRay.js'
import { VolumeTexture } from './VolumeTexture.js'

/** The options of a `VolumeMark`. */
export interface VolumeMarkOptions extends MarkOptions, VolumePlacement {
  data: VolumeData
  /** Default: `viridis`. */
  ramp?: ColorRamp
  /** The values of the ramp's first and last colours. Values outside take the nearest one. Default: the lowest and highest. */
  valueRange?: Domain
  /**
   * How much each value hides, from 0 to 1, at even steps along `valueRange`: `[0, 0, 1]` shows the upper half only. Default: `[0, 1]`, more
   * the higher it is.
   */
  opacities?: readonly number[]
  /** How thick the fog is: at 1, a fully opaque value fades what is a box's length behind it to a third. Default: 12. */
  density?: number
  /** `'maximum'` shows the highest value on each line of sight instead of a fog, as for vessels in a scan. Default: `'fog'`. */
  mode?: 'fog' | 'maximum'
  /** Fades all of it. Default: 1. */
  opacity?: number
  /** How many times each line of sight is read: fewer is faster, and coarser. Default: once per place, from 48 to 256. */
  steps?: number
}

const STEP_LIMITS = { least: 48, most: 256 } as const
/** A line of sight whose values show less than this has nothing to point at. */
const FAINTEST = 0.05
const DEFAULT_OPACITIES = [0, 1] as const

/** How much a level from 0 to 1 hides. */
const readOpacity = (opacities: readonly number[], level: number): number => {
  const place = level * (opacities.length - 1)
  const before = Math.min(opacities.length - 1, Math.floor(place))
  const after = Math.min(opacities.length - 1, before + 1)

  return opacities[before]! + (opacities[after]! - opacities[before]!) * (place - before)
}

/**
 * Values through space as a coloured fog, thicker where they are higher: a scan, a cloud, a probability. Other colours, opacities and ranges
 * cost nothing. The GPU reads the volume along the line of sight of every pixel, so its cost is that of the pixels it covers. Solid marks
 * inside it look as if they were behind it. For linear axes.
 *
 * @example
 * ```ts
 * import { createVolumeData, inferno } from '@plotkit/core'
 * import { Axes3DMark, Plot3D, VolumeMark } from '@plotkit/three'
 * const area = { xRange: [-2, 2], yRange: [-2, 2], zRange: [-2, 2] } as const
 * const data = createVolumeData((x, y, z) => Math.exp(-x * x - y * y - z * z), { ...area, columns: 64, rows: 64, layers: 64 })
 * const plot = new Plot3D({ proportions: [1, 1, 1] }).add(new Axes3DMark(), new VolumeMark({ data, ...area, ramp: inferno }))
 * ```
 */
export class VolumeMark extends Mark3D<VolumeMarkOptions> {
  protected readonly ramp = new RampTexture()
  protected values: VolumeTexture
  protected program: VolumeMaterial
  protected readonly mesh: PlotMesh3D
  protected writtenRamp: { readonly ramp: ColorRamp; readonly opacities: readonly number[] } | null = null

  constructor(options: VolumeMarkOptions) {
    super(options)
    this.values = new VolumeTexture(options.data)
    this.program = createVolumeMaterial(this.values.texture, this.ramp.texture)
    // Corners from 0 to 1
    this.mesh = new PlotMesh3D(new BoxGeometry().translate(0.5, 0.5, 0.5), this.program.material)
    this.add(this.mesh)
  }

  override get swatch(): MarkSwatch {
    return { shape: 'box', color: createRampSwatch(this.options.ramp ?? viridis) }
  }

  override get colorScale(): MarkColorScale {
    const { ramp = viridis, data } = this.options

    return { ramp, range: this.readValueRange(), source: data }
  }

  override readExtent(): MarkExtent {
    const { xRange, yRange, zRange } = this.placed

    return { x: xRange, y: yRange, z: zRange, yPadding: 0, zPadding: 0 }
  }

  /** The place that shows most at a point: the one that adds most to its colour, or the highest value. */
  override findHit(xPixels: number, yPixels: number, frame: PlotFrame3D): MarkHit | null {
    const { opacities = DEFAULT_OPACITIES, density = 12, mode } = this.options
    const [low, high] = this.readValueRange()
    const ray = castVolumeRay(this.placed, frame, [xPixels, yPixels])

    if (ray === null) return null

    let [strongest, found, left] = [0, -1, 1]

    for (let step = 0; step <= ray.steps; step++) {
      const level = Math.min(1, Math.max(0, (ray.read(step) - low) / (high - low || 1)))

      if (Number.isNaN(level)) continue

      const hidden = 1 - Math.exp(-readOpacity(opacities, level) * density * ray.stepLength)
      const share = mode === 'maximum' ? level : hidden * left

      left *= 1 - hidden
      if (share <= strongest) continue

      strongest = share
      found = step
    }

    return found < 0 || (mode !== 'maximum' && 1 - left < FAINTEST) ? null : ray.createHit(found)
  }

  override dispose(): void {
    super.dispose()
    this.mesh.geometry.dispose()
    this.values.dispose()
    this.ramp.dispose()
    this.program.material.dispose()
  }

  protected get placed(): PlacedVolume {
    return placeVolume(this.options.data, this.options)
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.data]
  }

  protected readValueRange(): Domain {
    return this.options.valueRange ?? this.options.data.readRange() ?? [0, 1]
  }

  protected override draw(frame: PlotFrame3D): void {
    const { mesh, options } = this
    const { data, opacity = 1 } = options
    const [low, high] = this.readValueRange()
    const [lowest, highest] = data.readRange() ?? [0, 1]
    const range = highest - lowest || 1

    if (data !== this.values.data) this.replaceValues(data)

    this.values.refresh()
    this.writeRamp()
    applyBox(mesh, frame)
    this.placeBox(frame)
    mesh.paint.set(1, 1, 1, opacity)
    mesh.detail.set((low - lowest) / range, range / (high - low || 1), 0, 0)
  }

  protected replaceValues(data: VolumeData): void {
    this.values.dispose()
    this.program.material.dispose()
    this.values = new VolumeTexture(data)
    this.program = createVolumeMaterial(this.values.texture, this.ramp.texture)
    this.mesh.material = this.program.material
  }

  /** The colours, with how much each hides as their alpha. */
  protected writeRamp(): void {
    const { ramp = viridis, opacities = DEFAULT_OPACITIES } = this.options

    if (this.writtenRamp?.ramp === ramp && this.writtenRamp.opacities === opacities) return

    if (opacities.length < 2) throw new Error(`VolumeMark: opacities needs at least two numbers, not ${opacities.length}. For one everywhere, repeat it.`)

    const table = createRampTable(ramp)

    for (let i = 0; i < 256; i++) table[i * 4 + 3] = Math.round(table[i * 4 + 3]! * Math.min(1, Math.max(0, readOpacity(opacities, i / 255))))

    this.writtenRamp = { ramp, opacities }
    this.ramp.writeTable(table)
  }

  /** Where the part of the volume inside the plot's box lies, and how to read it there. */
  protected placeBox(frame: PlotFrame3D): void {
    const { low, high, scale, offset, eye, shape } = this.program.uniforms
    const { data, density = 12, mode, steps = Math.max(data.columns, data.rows, data.layers) } = this.options
    const { proportions, inverse } = frame.space
    const { start, span } = measureVolume(this.placed, frame)
    const counts = [data.columns, data.rows, data.layers]
    const [from, to] = [Math.min, Math.max].map(pick => start.map((place, axis) => Math.min(1, Math.max(0, pick(place, place + span[axis]!))))) as [
      number[],
      number[],
    ]
    // A value stands in the middle of its cell of the texture
    const scales = counts.map((count, axis) => (count - 1) / count / span[axis]!)
    const offsets = counts.map((count, axis) => 0.5 / count - start[axis]! * scales[axis]!)

    low.set(from[0]!, from[1]!, from[2]!, Math.round(Math.min(STEP_LIMITS.most, Math.max(this.options.steps ?? STEP_LIMITS.least, steps))))
    high.set(to[0]!, to[1]!, to[2]!, mode === 'maximum' ? 1 : 0)
    scale.set(scales[0]!, scales[1]!, scales[2]!, 0)
    offset.set(offsets[0]!, offsets[1]!, offsets[2]!, 0)
    // What a step in depth does to a place, whatever the pixel
    eye.set(inverse.elements[8]!, inverse.elements[9]!, inverse.elements[10]!, inverse.elements[11]!)
    shape.set(proportions[0], proportions[1], proportions[2], density)
    this.mesh.visible = from.every((place, axis) => place < to[axis]!)
  }
}
