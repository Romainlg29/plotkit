import type { Domain } from './scale.js'
import { type FieldArea, readField, type VectorField, type VectorFunction } from './vectorField.js'

/** The options of `traceStreamlines`. */
export interface StreamlineOptions extends FieldArea {
  /** About how many lines fit side by side along each axis: more is denser. Default: 25. */
  density?: number
}

/** Lines that follow a field. */
export interface Streamlines {
  /** The points of every line, one after the other in the direction of the field, with a NaN between two lines. */
  readonly x: Float64Array
  readonly y: Float64Array
  /** How long the field's vector is at each point. */
  readonly magnitudes: Float64Array
}

/** Parts of the distance between two lines: the length of a step, how near another one ends a line, and the shortest line kept. */
const STEP = 0.2
const NEAREST = 0.5
const SHORTEST = 2
/** Enough to go around a page of small whirls, and an end for a line that spirals for ever. */
const MOST_STEPS = 4000
/** Places to start from, as steps along a line. */
const SEED_STEPS = 5

/** A point with both places from 0 to 1 across the area. */
interface TracedPoint {
  readonly across: number
  readonly up: number
  readonly magnitude: number
}

/** The points of the lines drawn, by cells as wide as the distance between two lines. */
class NearbyPoints {
  protected readonly cells = new Map<number, TracedPoint[]>()
  protected readonly side: number

  constructor(side: number) {
    this.side = side
  }

  add(point: TracedPoint): void {
    const cell = this.findCell(point.across, point.up)
    const points = this.cells.get(cell)

    if (points === undefined) this.cells.set(cell, [point])
    else points.push(point)
  }

  hasWithin(across: number, up: number, reach: number): boolean {
    for (let row = -1; row <= 1; row++) {
      for (let column = -1; column <= 1; column++) {
        const points = this.cells.get(this.findCell(across + column / this.side, up + row / this.side))

        if (points?.some(point => (point.across - across) ** 2 + (point.up - up) ** 2 < reach * reach) === true) return true
      }
    }

    return false
  }

  protected findCell(across: number, up: number): number {
    // Two more on each side for the neighbours of those at an edge
    return (Math.floor(up * this.side) + 2) * (this.side + 5) + Math.floor(across * this.side) + 2
  }
}

/**
 * Lines that stay about as far from each other everywhere (Jobard and Lefer, 1997): each new one starts beside one already drawn, and ends
 * where it comes too near another.
 */
class StreamlineTracer {
  readonly lines: TracedPoint[][] = []
  protected readonly field: VectorFunction
  protected readonly xRange: Domain
  protected readonly yRange: Domain
  protected readonly distance: number
  protected readonly drawn: NearbyPoints

  constructor(field: VectorFunction, { xRange, yRange }: FieldArea, density: number) {
    this.field = field
    this.xRange = xRange
    this.yRange = yRange
    this.distance = 1 / density
    this.drawn = new NearbyPoints(Math.ceil(density))
  }

  trace(): void {
    this.fillFrom(0.5, 0.5)
    // Parts that no line leads to
    const places = Math.ceil(1 / this.distance)

    for (let row = 0; row < places; row++) {
      for (let column = 0; column < places; column++) this.fillFrom((column + 0.5) / places, (row + 0.5) / places)
    }
  }

  /** Draws the line through a place, then those beside it, until there is no more room. */
  protected fillFrom(across: number, up: number): void {
    const first = this.lines.length

    this.addLine(across, up)
    for (let i = first; i < this.lines.length; i++) {
      const line = this.lines[i]!

      for (let j = 0; j + 1 < line.length; j += SEED_STEPS) {
        const [point, next] = [line[j]!, line[j + 1]!]
        const [along, away] = [next.across - point.across, next.up - point.up]
        const scale = (this.distance * 1.001) / (Math.hypot(along, away) || 1)

        this.addLine(point.across - away * scale, point.up + along * scale)
        this.addLine(point.across + away * scale, point.up - along * scale)
      }
    }
  }

  protected addLine(across: number, up: number): void {
    const start = this.readPoint(across, up)

    if (start === null || this.drawn.hasWithin(across, up, this.distance)) return

    const own = new NearbyPoints(Math.ceil(1 / this.distance))
    const forwards = this.follow(start, 1, own)
    const backwards = this.follow(start, -1, own)
    const line = [...backwards.toReversed(), start, ...forwards]

    if ((line.length - 1) * STEP < SHORTEST) return

    for (const point of line) this.drawn.add(point)

    this.lines.push(line)
  }

  /** Goes one way from a point until the field, the room or its own path ends it. */
  protected follow(start: TracedPoint, sign: 1 | -1, own: NearbyPoints): TracedPoint[] {
    const points: TracedPoint[] = []
    const nearest = this.distance * NEAREST
    // Its last points are always near: they are held back until it is well past them
    const lag = Math.ceil((2 * NEAREST) / STEP)
    let point = start

    for (let i = 0; i < MOST_STEPS; i++) {
      const next = this.step(point, sign * this.distance * STEP)

      if (next === null || this.drawn.hasWithin(next.across, next.up, nearest) || own.hasWithin(next.across, next.up, nearest * 0.5)) break

      points.push(next)
      if (i >= lag) own.add(points[i - lag]!)

      point = next
    }

    for (const held of points.slice(-lag)) own.add(held)

    return points
  }

  /** One step of Runge and Kutta's fourth order method, as long for a slow field as for a fast one. */
  protected step(point: TracedPoint, length: number): TracedPoint | null {
    const first = this.readDirection(point.across, point.up)
    const second = first && this.readDirection(point.across + (first[0] * length) / 2, point.up + (first[1] * length) / 2)
    const third = second && this.readDirection(point.across + (second[0] * length) / 2, point.up + (second[1] * length) / 2)
    const fourth = third && this.readDirection(point.across + third[0] * length, point.up + third[1] * length)

    if (first === null || second === null || third === null || fourth === null) return null

    return this.readPoint(
      point.across + ((first[0] + 2 * second[0] + 2 * third[0] + fourth[0]) * length) / 6,
      point.up + ((first[1] + 2 * second[1] + 2 * third[1] + fourth[1]) * length) / 6,
    )
  }

  protected readVector(across: number, up: number): readonly [alongX: number, alongY: number] | null {
    const { xRange, yRange } = this

    return this.field(xRange[0] + across * (xRange[1] - xRange[0]), yRange[0] + up * (yRange[1] - yRange[0]))
  }

  protected readPoint(across: number, up: number): TracedPoint | null {
    const vector = this.readVector(across, up)

    return vector === null ? null : { across, up, magnitude: Math.hypot(vector[0], vector[1]) }
  }

  /** The way the field goes on the area, a unit long; null where it stands still. */
  protected readDirection(across: number, up: number): readonly [number, number] | null {
    const vector = this.readVector(across, up)

    if (vector === null) return null

    const [along, away] = [vector[0] / (this.xRange[1] - this.xRange[0]), vector[1] / (this.yRange[1] - this.yRange[0])]
    const length = Math.hypot(along, away)

    return length > 0 ? [along / length, away / length] : null
  }
}

/**
 * Traces lines that follow a field, evenly spaced: what a `StreamlineMark` draws. It takes some tens of milliseconds.
 *
 * @example
 * ```ts
 * import { traceStreamlines } from '@plotkit/core'
 * import { LineMark } from '@plotkit/three'
 * const lines = traceStreamlines((x, y) => [-y, x], { xRange: [-1, 1], yRange: [-1, 1], density: 12 })
 * const mark = new LineMark({ data: lines })
 * ```
 */
export const traceStreamlines = (field: VectorField, options: StreamlineOptions): Streamlines => {
  const { xRange, yRange, density = 25 } = options

  if (!(density >= 1) || density > 200) throw new Error(`traceStreamlines: density goes from 1 to 200 lines side by side, not ${density}.`)

  const tracer = new StreamlineTracer(readField(field, options), options, density)

  tracer.trace()
  const length = tracer.lines.reduce((sum, line) => sum + line.length + 1, 0)
  const lines = { x: new Float64Array(length), y: new Float64Array(length), magnitudes: new Float64Array(length) }
  let written = 0

  for (const line of tracer.lines) {
    for (const { across, up, magnitude } of line) {
      lines.x[written] = xRange[0] + across * (xRange[1] - xRange[0])
      lines.y[written] = yRange[0] + up * (yRange[1] - yRange[0])
      lines.magnitudes[written++] = magnitude
    }

    lines.x[written] = Number.NaN
    lines.y[written] = Number.NaN
    lines.magnitudes[written++] = Number.NaN
  }

  return lines
}
