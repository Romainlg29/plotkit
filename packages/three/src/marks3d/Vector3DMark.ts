import type { VectorData3D } from '@plotkit/core'

import { type ArrowOptions, applyArrowStyle, readArrowColorScale, readArrowSwatch } from '../marks/arrowOptions.js'
import { readSlope } from '../marks/ArrowMesh.js'
import type { MarkOptions } from '../marks/Mark.js'
import type { MarkColorScale, MarkSwatch } from '../marks/markColors.js'
import { writeColors } from '../marks/pointColors.js'
import { type ReadableParts, readPoints } from '../marks/readableParts.js'
import { HEAD } from '../materials/arrowMaterial.js'
import { readArrow3DMaterial } from '../materials/arrow3DMaterial.js'
import { InstanceBuffers, type InstanceShape } from '../nodes/InstanceBuffers.js'
import { applyFrame3D, PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import type { MarkHit } from './Mark3D.js'
import { PointMark3D } from './PointMark3D.js'
import { findPoint } from './PointPositions.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `Vector3DMark`. */
export interface Vector3DMarkOptions extends MarkOptions, ArrowOptions, MovingMarkOptions {
  /**
   * Where each arrow stands and how far it goes along x, y and z. `sampleVectorField3D` makes it from a function. Read once: pass another
   * object after a change.
   */
  data: VectorData3D
}

const SIDES = 10
const SHORTEST_LENGTH = 14
const LONGEST_LENGTH = 60

/** A shaft, open at the neck where the head covers it, and a cone with a base. */
const createArrow = (): InstanceShape => {
  const [positions, normals, triangles]: [number[], number[], number[]] = [[], [], []]
  const addRing = (radius: number, along: number, face: (across: number, up: number) => readonly number[]): number => {
    const first = positions.length / 3

    for (let i = 0; i < SIDES; i++) {
      const angle = (i / SIDES) * 2 * Math.PI
      const [across, up] = [Math.cos(angle), Math.sin(angle)]

      positions.push(across * radius, up * radius, along)
      normals.push(...face(across, up))
    }

    return first
  }
  const join = (first: number, second: number): void => {
    for (let i = 0; i < SIDES; i++) {
      const next = (i + 1) % SIDES

      triangles.push(first + i, first + next, second + i, second + i, first + next, second + next)
    }
  }
  const slope = Math.hypot(HEAD.length, HEAD.halfWidth)
  const radius = HEAD.halfWidth * 2
  const outwards = (across: number, up: number): number[] => [across, up, 0]
  const backwards = (): number[] => [0, 0, -1]
  const slanted = (across: number, up: number): number[] => [(across * HEAD.length) / slope, (up * HEAD.length) / slope, HEAD.halfWidth / slope]

  join(addRing(0, 0, backwards), addRing(1, 0, backwards))
  join(addRing(1, 0, outwards), addRing(1, 1, outwards))
  join(addRing(1, 1, backwards), addRing(radius, 1, backwards))
  join(addRing(radius, 1, slanted), addRing(0, 2, slanted))

  return { positions, normals, triangles }
}

/**
 * An arrow at each of some points in space: a flow, a magnetic field. They are round and lit, hide each other, and keep their size in pixels.
 *
 * @example
 * ```ts
 * import { sampleVectorField3D, viridis } from '@plotkit/core'
 * import { Axes3DMark, Plot3D, Vector3DMark } from '@plotkit/three'
 * const area = { xRange: [-1, 1], yRange: [-1, 1], zRange: [0, 1], columns: 8, rows: 8, layers: 4 } as const
 * const data = sampleVectorField3D((x, y, z) => [-y, x, 0.3 * z], area)
 * const plot = new Plot3D().add(new Axes3DMark(), new Vector3DMark({ data, ramp: viridis }))
 * ```
 */
export class Vector3DMark extends PointMark3D<Vector3DMarkOptions> {
  protected readonly buffers = new InstanceBuffers(
    [
      { name: 'center', kind: 'vec3' },
      { name: 'direction', kind: 'vec3' },
      { name: 'magnitude', kind: 'float' },
      { name: 'color', kind: 'color' },
    ],
    createArrow(),
  )

  protected readonly mesh = new PlotMesh3D(this.buffers.geometry, readArrow3DMaterial(true))
  protected written: readonly unknown[] = []
  protected largest: { readonly data: VectorData3D; readonly magnitude: number } | null = null

  constructor(options: Vector3DMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<Vector3DMarkOptions> {
    return { data: 'columns' }
  }

  /** The largest magnitude there is. */
  get largestMagnitude(): number {
    const { data } = this.options

    if (this.largest?.data !== data) {
      let magnitude = 0

      // A NaN compares false
      for (let i = 0; i < data.x.length; i++) if (this.readMagnitude(i) > magnitude) magnitude = this.readMagnitude(i)

      this.largest = { data, magnitude }
    }

    return this.largest.magnitude
  }

  override get swatch(): MarkSwatch {
    return readArrowSwatch(this.options)
  }

  override get colorScale(): MarkColorScale | null {
    return readArrowColorScale(this.options, this.largestMagnitude)
  }

  override readParts(): ReadableParts {
    const points = readPoints(this.series)

    return {
      ...points,
      readPart: index => {
        const part = points.readPart(index)
        const magnitude = this.readMagnitude(index)

        return part === null || Number.isNaN(magnitude) ? null : { ...part, values: [{ name: 'magnitude', value: magnitude }] }
      },
    }
  }

  override findHit(xPixels: number, yPixels: number, frame: PlotFrame3D): MarkHit | null {
    const { series, buffers, positions, options } = this
    const written = { series, positions: buffers.floats('center'), origin: positions.origin }

    return findPoint(written, { x: xPixels, y: yPixels, touching: options.width ?? 2 }, frame)
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  protected override draw(frame: PlotFrame3D): void {
    const { options, mesh, positions, largestMagnitude: largest } = this
    const { width = 2, length = this.readUsualLength(frame), opacity = 1, fill = frame.ink } = options
    const { scale, proportions } = frame.space
    const alpha = this.colorScale === null && options.fills === undefined ? frame.readColor(fill)[3] : 1

    this.writeChanges(frame)
    const [originX, originY, originZ] = positions.origin

    applyFrame3D(mesh, frame, { originX, originY, originZ })
    applyArrowStyle(mesh, options, { length: length / scale, width: width / scale, largest, ink: frame.ink, readColor: frame.readColor })
    mesh.detail.setZ(proportions[0]).setW(proportions[1])
    mesh.valueRange.setZ(proportions[2])
    mesh.material = readArrow3DMaterial(alpha * opacity >= 1)
  }

  protected readMagnitude(index: number): number {
    const { alongX, alongY, alongZ } = this.options.data

    return Math.hypot(alongX[index]!, alongY[index]!, alongZ[index]!)
  }

  protected writeChanges(frame: PlotFrame3D): void {
    const { series, positions, buffers, mesh } = this
    const { data, fills } = this.options
    const changed = positions.update(series, frame)
    const sources = [data, fills, fills === undefined ? null : frame.readColor]

    if (changed === null && sources.every((source, i) => source === this.written[i])) return

    const { length } = series

    this.written = sources
    buffers.reserve(length)
    mesh.geometry = buffers.geometry
    mesh.visible = length > 0
    positions.write(buffers.floats('center'), series, { from: 0, to: length })
    this.writeDirections(frame)
    writeColors(buffers.colors('color'), fills, { count: length, first: 0 }, frame.readColor)
    buffers.commit(length)
  }

  protected writeDirections({ x, y, z }: PlotFrame3D): void {
    const { data } = this.options
    const centers = this.buffers.floats('center')
    const directions = this.buffers.floats('direction')
    const magnitudes = this.buffers.floats('magnitude')
    const axes = [
      { scale: x.scale, places: data.x, along: data.alongX },
      { scale: y.scale, places: data.y, along: data.alongY },
      { scale: z.scale, places: data.z, along: data.alongZ },
    ]

    for (let i = 0; i < data.x.length; i++) {
      const magnitude = this.readMagnitude(i)
      const isShown = magnitude > 0 && Number.isFinite(centers[i * 3]! + centers[i * 3 + 1]! + centers[i * 3 + 2]! + magnitude)

      magnitudes[i] = isShown ? magnitude : 0
      for (const [axis, { scale, places, along }] of axes.entries()) {
        directions[i * 3 + axis] = isShown ? (along[i]! / magnitude) * readSlope(scale, places[i]!) : 0
        // Shaders make no promise about NaN
        if (!isShown) centers[i * 3 + axis] = 0
      }
    }
  }

  /** About as far as from one arrow to the next. */
  protected readUsualLength({ x, y, z, space }: PlotFrame3D): number {
    const { series } = this
    const sides = ([x, y, z] as const).map((view, axis) => {
      const range = series.readRange((['x', 'y', 'z'] as const)[axis]!)

      return range === null ? 0 : Math.abs(view.toFraction(range[1]) - view.toFraction(range[0])) * space.proportions[axis]! * space.scale
    })
    // Points on a plane are apart in two directions only
    const spread = sides.filter(side => side > 1)
    const spacing = (spread.reduce((product, side) => product * side, 1) / Math.max(1, series.length)) ** (1 / Math.max(1, spread.length))

    return Math.min(LONGEST_LENGTH, Math.max(SHORTEST_LENGTH, spacing * 0.9))
  }
}
