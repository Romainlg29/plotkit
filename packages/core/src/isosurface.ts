import { CELL_EDGES, readIsosurfaceCases } from './isosurfaceCases.js'
import type { VolumeData } from './VolumeData.js'

/** A surface made of triangles. */
export interface SurfaceTriangles {
  /** The column, row and layer of each corner, three numbers each: between the places of the volume. */
  readonly positions: Float32Array<ArrayBuffer>
  /** Which way the surface faces at each corner, along columns, rows and layers: towards lower values. Not of a set length. */
  readonly normals: Float32Array<ArrayBuffer>
  /** Three corners per triangle, by number: anticlockwise, seen from where values are lower. */
  readonly triangles: Uint32Array<ArrayBuffer>
}

const NO_CORNER = -1
/** Its sign bit stays when it is shifted and joined to another face. */
const HOLE = -256
const EDGE_CORNERS = Uint8Array.from(CELL_EDGES, ([corner]) => corner)
const EDGE_AXES = Uint8Array.from(CELL_EDGES, ([, axis]) => axis)

const growFloats = (list: Float32Array<ArrayBuffer>, needed: number): Float32Array<ArrayBuffer> => {
  if (needed <= list.length) return list

  const larger = new Float32Array(Math.max(needed, list.length * 2))

  larger.set(list)

  return larger
}

/**
 * Goes through the cells layer by layer. Triangles share their corners: those of the last two layers are remembered by the edge they are on.
 */
class IsosurfaceTracer {
  protected positions = new Float32Array(3 * 1024)
  protected normals = new Float32Array(3 * 1024)
  protected triangles = new Uint32Array(3 * 2048)
  protected cornerCount = 0
  protected indexCount = 0
  protected readonly values: Float32Array
  protected readonly counts: Int32Array
  /** How far apart two neighbours along each axis are stored. */
  protected readonly strides: Int32Array
  protected readonly level: number
  /** The corner on each edge, three edges per place, for an even layer and an odd one. */
  protected readonly known: Int32Array

  constructor({ values, columns, rows, layers }: VolumeData, level: number) {
    this.values = values
    this.level = level
    this.counts = Int32Array.of(columns, rows, layers)
    this.strides = Int32Array.of(1, columns, columns * rows)
    this.known = new Int32Array(columns * rows * 6).fill(NO_CORNER)
  }

  trace(): SurfaceTriangles {
    const layers = this.counts[2]!
    const half = this.known.length / 2

    for (let layer = 0; layer + 1 < layers; layer++) {
      // What was known of the layer below this one makes room for the one above it
      const above = ((layer + 1) & 1) * half

      this.known.fill(NO_CORNER, above, above + half)
      this.traceLayer(layer)
    }

    return {
      positions: this.positions.slice(0, this.cornerCount * 3),
      normals: this.normals.slice(0, this.cornerCount * 3),
      triangles: this.triangles.slice(0, this.indexCount),
    }
  }

  /** @hot */
  protected traceLayer(layer: number): void {
    const columns = this.counts[0]!
    const rows = this.counts[1]!
    const start = layer * this.strides[2]!
    const cases = readIsosurfaceCases()

    for (let row = 0; row + 1 < rows; row++) {
      const first = start + row * columns
      let face = this.readFace(first)

      // Two neighbours share the face between them
      for (let place = first; place + 1 < first + columns; place++) {
        const next = this.readFace(place + 1)
        const shape = face | (next << 1)

        // Next to a hole, which makes it negative, there is no surface
        if (shape > 0 && shape < 255) this.addTriangles(cases[shape]!, place)

        face = next
      }
    }
  }

  /** Which of the four corners of a cell in one column are above the level, as the bits 0, 2, 4 and 6; HOLE when one has no value. @hot */
  protected readFace(place: number): number {
    const { values, level } = this
    const columns = this.strides[1]!
    const up = this.strides[2]!
    const first = values[place]!
    const second = values[place + columns]!
    const third = values[place + up]!
    const fourth = values[place + up + columns]!

    if (Number.isNaN(first + second + third + fourth)) return HOLE

    return (first > level ? 1 : 0) | (second > level ? 4 : 0) | (third > level ? 16 : 0) | (fourth > level ? 64 : 0)
  }

  /** @hot */
  protected addTriangles(edges: Uint8Array, place: number): void {
    if (this.indexCount + edges.length > this.triangles.length) this.growTriangles()

    for (let i = 0; i < edges.length; i++) this.triangles[this.indexCount++] = this.findCorner(edges[i]!, place)
  }

  protected growTriangles(): void {
    const larger = new Uint32Array(this.triangles.length * 2)

    larger.set(this.triangles)
    this.triangles = larger
  }

  /** The number of the corner on an edge of the cell at a place, made when no cell before it did. @hot */
  protected findCorner(edge: number, place: number): number {
    const { strides, known } = this
    const corner = EDGE_CORNERS[edge]!
    const axis = EDGE_AXES[edge]!
    const start = place + (corner & 1) + ((corner >> 1) & 1) * strides[1]! + (corner >> 2) * strides[2]!
    const slot = (start % (2 * strides[2]!)) * 3 + axis
    let found = known[slot]!

    if (found === NO_CORNER) {
      found = this.addCorner(start, axis)
      known[slot] = found
    }

    return found
  }

  /** @hot */
  protected addCorner(start: number, axis: number): number {
    const { strides, values, level } = this
    const end = start + strides[axis]!
    const fraction = (level - values[start]!) / (values[end]! - values[start]!)
    const number = this.cornerCount++
    const offset = number * 3

    this.positions = growFloats(this.positions, offset + 3)
    this.normals = growFloats(this.normals, offset + 3)
    const { positions, normals } = this

    positions[offset] = start % strides[1]!
    positions[offset + 1] = Math.floor((start % strides[2]!) / strides[1]!)
    positions[offset + 2] = Math.floor(start / strides[2]!)
    for (let along = 0; along < 3; along++) {
      const place = positions[offset + along]!
      const slope = this.readSlope(start, along, place)

      normals[offset + along] = -(slope + (this.readSlope(end, along, along === axis ? place + 1 : place) - slope) * fraction)
    }

    positions[offset + axis]! += fraction

    return number
  }

  /** How fast values grow along an axis at a place, from its neighbours: one of them at an edge or beside a hole. @hot */
  protected readSlope(index: number, axis: number, place: number): number {
    const { values } = this
    const stride = this.strides[axis]!
    const value = values[index]!
    const before = place > 0 ? value - values[index - stride]! : Number.NaN
    const after = place + 1 < this.counts[axis]! ? values[index + stride]! - value : Number.NaN

    if (Number.isNaN(before)) return Number.isNaN(after) ? 0 : after

    return Number.isNaN(after) ? before : (before + after) / 2
  }
}

/**
 * The surface through a volume where its values cross a level: what an `IsosurfaceMark` draws, for an export or a mark of your own. A
 * million values take some tens of milliseconds.
 *
 * @example
 * ```ts
 * import { traceIsosurface, VolumeData } from '@plotkit/core'
 * const volume = new VolumeData({ columns: 2, rows: 2, layers: 2, values: [1, 0, 0, 0, 0, 0, 0, 0] })
 * const { positions, triangles } = traceIsosurface(volume, 0.5)
 * console.log(positions.length / 3, triangles.length / 3) // 3 corners, 1 triangle
 * ```
 */
export const traceIsosurface = (volume: VolumeData, level: number): SurfaceTriangles => new IsosurfaceTracer(volume, level).trace()
