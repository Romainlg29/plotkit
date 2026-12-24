import { type ColorRamp, type Domain, type SurfaceTriangles, traceIsosurface, viridis, type VolumeData } from '@plotkit/core'
import { BufferAttribute, BufferGeometry } from 'three'

import type { MarkExtent, MarkOptions, Subscribable } from '../marks/Mark.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from '../marks/markColors.js'
import { type IsosurfaceSide, readIsosurfaceMaterial } from '../materials/isosurfaceMaterial.js'
import { readRampRow } from '../materials/rampAtlas.js'
import { applyFrame3D, PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import { Mark3D, type MarkHit } from './Mark3D.js'
import { castVolumeRay, type PlacedVolume, placeVolume, type VolumePlacement } from './volumeRay.js'

/** The options of an `IsosurfaceMark`. */
export interface IsosurfaceMarkOptions extends MarkOptions, VolumePlacement {
  data: VolumeData
  /** The values to draw a surface at, or how many, evenly between the lowest and the highest. From the outside in when they are see-through. Default: 1. */
  levels?: number | readonly number[]
  /** One colour for all of them, in place of `ramp`. */
  fill?: string
  /** Colours each surface by its value, or by `values` where it goes through them. Default: `viridis`. */
  ramp?: ColorRamp
  /** The values of the ramp's first and last colours. Default: the lowest and highest. */
  valueRange?: Domain
  /** Other values to colour the surfaces by, at the same places as `data`: the pressure on a surface of equal speed. */
  values?: VolumeData
  /** One for all, or one per level: solid inside see-through ones. Default: 1. */
  opacity?: number | readonly number[]
  /** How strong light and shade are, from 0 for flat colours to 1. Default: 0.8. */
  shading?: number
}

const REFINEMENTS = 12

/** A surface as it was traced; its halves are drawn apart when it is see-through. */
interface TracedSurface {
  readonly level: number
  readonly geometry: BufferGeometry
  readonly back: PlotMesh3D
  readonly front: PlotMesh3D
}

/**
 * Surfaces through a volume where its values are the same, as the heights on a map are lines: the shape of a tissue in a scan, or of a field.
 * Turning them costs nothing; another level is traced in some milliseconds, so a slider may move it. For linear axes.
 *
 * @example
 * ```ts
 * import { createVolumeData } from '@plotkit/core'
 * import { Axes3DMark, IsosurfaceMark, Plot3D } from '@plotkit/three'
 * const area = { xRange: [-3, 3], yRange: [-3, 3], zRange: [-3, 3] } as const
 * const data = createVolumeData((x, y, z) => Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z), { ...area, columns: 60, rows: 60, layers: 60 })
 * const plot = new Plot3D({ proportions: [1, 1, 1] }).add(new Axes3DMark(), new IsosurfaceMark({ data, ...area, levels: [0.4], fill: '#257de0' }))
 * ```
 */
export class IsosurfaceMark extends Mark3D<IsosurfaceMarkOptions> {
  protected surfaces: TracedSurface[] = []
  protected traced: { readonly data: VolumeData; readonly version: number; readonly values: VolumeData | undefined; readonly valuesVersion: number } | null =
    null

  /** The values it draws a surface at. */
  get levels(): readonly number[] {
    const { data, levels = 1 } = this.options

    if (typeof levels !== 'number') return levels

    const [low, high] = data.readRange() ?? [0, 0]

    return Array.from({ length: low === high ? 0 : levels }, (_empty, i) => low + ((high - low) * (i + 1)) / (levels + 1))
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
    const { xRange, yRange, zRange } = this.placed

    return { x: xRange, y: yRange, z: zRange, yPadding: 0, zPadding: 0 }
  }

  override findHit(xPixels: number, yPixels: number, frame: PlotFrame3D): MarkHit | null {
    const ray = castVolumeRay(this.placed, frame, [xPixels, yPixels])
    const { levels } = this

    if (ray === null) return null

    let before = ray.read(0)

    for (let step = 1; step <= ray.steps; step++) {
      const value = ray.read(step)
      const crossed = findCrossed(levels, before, value)

      if (crossed !== undefined) return ray.createHit(refine(ray, step, crossed))

      before = value
    }

    return null
  }

  override dispose(): void {
    super.dispose()
    this.clearSurfaces()
  }

  protected get placed(): PlacedVolume {
    return placeVolume(this.options.data, this.options)
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.data, this.options.values]
  }

  protected readValueRange(): Domain {
    const { valueRange, values, data } = this.options

    return valueRange ?? (values ?? data).readRange() ?? [0, 1]
  }

  protected override draw(frame: PlotFrame3D): void {
    const { fill, opacity = 1 } = this.options
    const [red, green, blue, alpha] = fill === undefined ? ([1, 1, 1, 1] as const) : frame.readColor(fill)

    this.traceSurfaces()
    for (const [i, { back, front }] of this.surfaces.entries()) {
      const shown = alpha * (typeof opacity === 'number' ? opacity : (opacity[i] ?? 1))

      this.placeMesh(front, frame, shown >= 1 ? 'solid' : 'front')
      // A solid one is drawn once, both sides together
      back.visible = shown < 1 && front.visible
      if (back.visible) this.placeMesh(back, frame, 'back')

      front.paint.set(red, green, blue, shown)
      back.paint.copy(front.paint)
    }
  }

  protected placeMesh(mesh: PlotMesh3D, frame: PlotFrame3D, side: IsosurfaceSide): void {
    const { xRange, yRange, zRange, data } = this.placed
    const { fill, ramp = viridis, shading = 0.8 } = this.options
    const { proportions } = frame.space
    const [low, high] = this.readValueRange()

    applyFrame3D(mesh, frame, { originX: xRange[0], originY: yRange[0], originZ: zRange[0] })
    // From here on x is a column, y a row and z a layer
    mesh.boxScale.x *= (xRange[1] - xRange[0]) / (data.columns - 1)
    mesh.boxScale.y *= (yRange[1] - yRange[0]) / (data.rows - 1)
    mesh.boxScale.z *= (zRange[1] - zRange[0]) / (data.layers - 1)
    const { x, y, z } = mesh.boxScale
    const isMirrored = x * y * z < 0

    mesh.style.set(1 / (x * proportions[0]), 1 / (y * proportions[1]), 1 / (z * proportions[2]), isMirrored ? -1 : 1)
    mesh.detail.set(fill === undefined ? readRampRow(ramp) : -1, shading, 0, 0)
    mesh.valueRange.set(low, 1 / (high - low || 1), 0, 0)
    mesh.material = readIsosurfaceMaterial(side === 'solid' || !isMirrored ? side : OTHER_SIDES[side])
  }

  /** Traces the levels that are new, and all of them when the volume changed. */
  protected traceSurfaces(): void {
    const { data, values } = this.options
    const { traced, levels } = this
    const valuesVersion = values?.version ?? 0
    const isKnown = traced?.data === data && traced.version === data.version && traced.values === values && traced.valuesVersion === valuesVersion

    if (isKnown && levels.length === this.surfaces.length && levels.every((level, i) => level === this.surfaces[i]!.level)) return

    if (values !== undefined) requireSameSize(data, values)

    const known = new Map(isKnown ? this.surfaces.map(({ level, geometry }) => [level, geometry]) : [])
    const next = levels.map(level => ({ level, geometry: known.get(level) ?? createGeometry(traceIsosurface(data, level), values ?? level) }))

    this.traced = { data, version: data.version, values, valuesVersion }
    this.clearSurfaces(new Set(next.map(({ geometry }) => geometry)))
    const surfaces = next.map(({ level, geometry }) => ({ level, geometry, back: createMesh(geometry), front: createMesh(geometry) }))
    // Far halves from the outside in, then near ones from the inside out: that is from back to front
    const meshes = [...surfaces.map(({ back }) => back), ...surfaces.toReversed().map(({ front }) => front)]

    for (const mesh of meshes) mesh.renderOrder = this.renderOrder

    this.surfaces = surfaces
    if (meshes.length > 0) this.add(...meshes)
  }

  protected clearSurfaces(kept: ReadonlySet<BufferGeometry> = new Set()): void {
    for (const { back, front, geometry } of this.surfaces) {
      this.remove(back, front)
      if (!kept.has(geometry)) geometry.dispose()
    }

    this.surfaces = []
  }
}

const OTHER_SIDES = { front: 'back', back: 'front' } as const

const createMesh = (geometry: BufferGeometry): PlotMesh3D => {
  const mesh = new PlotMesh3D(geometry, readIsosurfaceMaterial('solid'))

  mesh.visible = (geometry.index?.count ?? 0) > 0

  return mesh
}

/** With the value to colour each corner by: its own level, or that of another volume there. */
const createGeometry = ({ positions, normals, triangles }: SurfaceTriangles, values: VolumeData | number): BufferGeometry => {
  const colored = new Float32Array(positions.length / 3)

  if (typeof values === 'number') colored.fill(values)
  else for (let i = 0; i < colored.length; i++) colored[i] = values.getValue(positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!) || 0

  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(positions, 3))
    .setAttribute('normal', new BufferAttribute(normals, 3))
    .setAttribute('value', new BufferAttribute(colored, 1))
    .setIndex(new BufferAttribute(triangles, 1))
}

/** The level between two values that is met first on the way from one to the other. */
const findCrossed = (levels: readonly number[], from: number, to: number): number | undefined =>
  levels
    .filter(level => (from - level) * (to - level) <= 0)
    .toSorted((first, second) => Math.abs(first - from) - Math.abs(second - from))
    .at(0)

/** Where, between a step and the one before it, the values cross a level. */
const refine = (ray: { read(step: number): number }, step: number, level: number): number => {
  const start = ray.read(step - 1) - level
  let [from, to] = [step - 1, step]

  for (let i = 0; i < REFINEMENTS; i++) {
    const middle = (from + to) / 2

    if (start * (ray.read(middle) - level) <= 0) to = middle
    else from = middle
  }

  return to
}

const requireSameSize = (data: VolumeData, values: VolumeData): void => {
  if (values.columns === data.columns && values.rows === data.rows && values.layers === data.layers) return

  throw new Error(`IsosurfaceMark: values needs the ${data.columns} columns, ${data.rows} rows and ${data.layers} layers of data.`)
}
