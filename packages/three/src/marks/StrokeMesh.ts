import { readStrokeMaterial } from '../materials/strokeMaterial.js'
import { applyPixelFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame } from '../PlotFrame.js'

/** How a line is drawn. */
export interface StrokeStyle {
  /** Any CSS colour. Default: the plot's ink. */
  stroke?: string
  /** In pixels, whatever the zoom. Default: 1.5. */
  width?: number
  /** Default: 1. */
  opacity?: number
  /** The lengths of a dash and of the gap after it, in pixels. Default: a solid line. */
  dash?: readonly [dash: number, gap: number]
  /** How far into the dashes the line starts, in pixels. Change it over time for marching dashes. Default: 0. */
  dashOffset?: number
}

/**
 * Lines from points, for the marks that draw some. @internal
 * @example
 *
 * @internal
 */
export class StrokeMesh extends PlotMesh {
  protected readonly buffers: InstanceBuffers
  protected segmentCount = 0

  constructor() {
    const buffers = new InstanceBuffers([
      { name: 'segmentStart', kind: 'vec4' },
      { name: 'segmentEnd', kind: 'vec4' },
      { name: 'segmentDistance', kind: 'float' },
    ])

    super(buffers.geometry, readStrokeMaterial())
    this.buffers = buffers
  }

  setStyle({ stroke, width = 1.5, opacity = 1, dash, dashOffset = 0 }: StrokeStyle, frame: PlotFrame, hasFlatEnds = false): void {
    const [red, green, blue, alpha] = frame.readColor(stroke ?? frame.ink)

    this.paint.set(red, green, blue, alpha * opacity)
    this.style.set(width / 2, hasFlatEnds ? 1 : 0, dash?.[0] ?? 0, dash?.[1] ?? 0)
    this.detail.x = dashOffset
  }

  /** Draws a line through `count` points, x then y of each. A NaN breaks it. */
  writeLine(points: Float32Array, count: number, isClosed = false): void {
    const available = isClosed ? count : count - 1

    this.buffers.reserve(Math.max(0, available))
    this.geometry = this.buffers.geometry
    this.segmentCount = writeSegments(points, count, isClosed, { starts: this.buffers.floats('segmentStart'), ends: this.buffers.floats('segmentEnd') })
    this.finish()
  }

  /** Draws separate lines, each from its x and y to another: four numbers per line. */
  writeSeparateLines(ends: readonly number[]): void {
    const count = ends.length / 4

    this.buffers.reserve(count)
    this.geometry = this.buffers.geometry
    const starts = this.buffers.floats('segmentStart')
    const finishes = this.buffers.floats('segmentEnd')

    for (let i = 0; i < count; i++) {
      for (let axis = 0; axis < 2; axis++) {
        const from = ends[i * 4 + axis]!
        const to = ends[i * 4 + 2 + axis]!

        starts[i * 4 + axis] = from
        starts[i * 4 + 2 + axis] = from
        finishes[i * 4 + axis] = to
        finishes[i * 4 + 2 + axis] = to
      }
    }

    this.segmentCount = count
    this.buffers.floats('segmentDistance').fill(0, 0, count)
    this.finish()
  }

  /** Draws separate lines given in pixels from the plot's top left, with flat ends. */
  drawPixelLines(ends: readonly number[], style: StrokeStyle, frame: PlotFrame): void {
    this.writeSeparateLines(ends)
    this.setStyle(style, frame, true)
    applyPixelFrame(this, frame)
  }

  /** Measures how far along the line each segment starts, in pixels: dashes need it again whenever the view moves. @hot */
  writeDistances(): void {
    const starts = this.buffers.floats('segmentStart')
    const ends = this.buffers.floats('segmentEnd')
    const distances = this.buffers.floats('segmentDistance')
    const { x: scaleX, z: scaleY } = this.projection
    let distance = 0

    for (let i = 0; i < this.segmentCount; i++) {
      const offset = i * 4
      const x = (ends[offset]! - starts[offset + 2]!) * scaleX
      const y = (ends[offset + 1]! - starts[offset + 3]!) * scaleY

      distances[i] = distance
      distance += Math.sqrt(x * x + y * y)
    }

    this.buffers.commit(this.segmentCount, DISTANCE_ONLY)
  }

  override dispose(): void {
    this.buffers.dispose()
  }

  protected finish(): void {
    this.buffers.commit(this.segmentCount)
    this.visible = this.segmentCount > 0
  }
}

const DISTANCE_ONLY = ['segmentDistance'] as const

/** @hot */
const isGap = (points: Float32Array, offset: number): boolean => Number.isNaN(points[offset]!) || Number.isNaN(points[offset + 1]!)

/** @hot */
const isSamePoint = (points: Float32Array, first: number, second: number): boolean =>
  points[first] === points[second] && points[first + 1] === points[second + 1]

/** @hot */
const copyPoint = (points: Float32Array, from: number, target: Float32Array, to: number): void => {
  target[to] = points[from]!
  target[to + 1] = points[from + 1]!
}

/**
 * One segment between every two points in a row, with the point before and the one after for its joints. A segment with no
 * neighbour repeats its own end, which the shader takes for the end of the line. Returns how many were written.
 * @hot
 */
const writeSegments = (points: Float32Array, count: number, isClosed: boolean, target: { starts: Float32Array; ends: Float32Array }): number => {
  const { starts, ends } = target
  const segments = isClosed ? count : count - 1
  let written = 0

  for (let i = 0; i < segments; i++) {
    const from = i * 2
    const to = ((i + 1) % count) * 2

    if (isGap(points, from) || isGap(points, to) || isSamePoint(points, from, to)) continue

    const before = i > 0 ? from - 2 : (count - 1) * 2
    const after = ((i + 2) % count) * 2
    const hasBefore = (i > 0 || isClosed) && !isGap(points, before)
    const hasAfter = (i + 2 < count || isClosed) && !isGap(points, after)

    copyPoint(points, hasBefore ? before : from, starts, written * 4)
    copyPoint(points, from, starts, written * 4 + 2)
    copyPoint(points, to, ends, written * 4)
    copyPoint(points, hasAfter ? after : to, ends, written * 4 + 2)
    written++
  }

  return written
}
