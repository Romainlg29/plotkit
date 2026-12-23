/** How a line goes from one sample to the next. */
export type Curve = 'linear' | 'step' | 'smooth'

/** Points as x then y of each, and for a band the y of its other edge. */
export interface DrawnPoints {
  readonly points: Float32Array
  readonly count: number
  readonly bases: Float32Array | null
}

/** The most pieces of a smooth curve between two samples. */
const MOST_PIECES = 64
/** A piece for every pixel or so of the view and the half more on each side that the points cover. */
const VIEWS_COVERED = 2

/**
 * Adds the points between samples that a curve goes through. Line and area marks each have one.
 * @example
 *
 * @internal
 */
export class CurvePoints {
  protected points = new Float32Array(0)
  protected bases = new Float32Array(0)
  protected count = 0

  /** The points to draw for a curve, in ascending x. Samples closer than two pixels stay as they are. */
  bend(drawn: DrawnPoints, curve: Curve, pixels: number): DrawnPoints {
    const pieces = Math.min(MOST_PIECES, Math.floor((pixels * VIEWS_COVERED) / Math.max(1, drawn.count)))

    if (curve === 'linear' || drawn.count < 2 || (curve === 'smooth' && pieces < 2)) return drawn

    this.count = 0
    this.reserve(drawn.count * (curve === 'step' ? 2 : pieces) + 1)
    if (curve === 'step') this.step(drawn)
    else this.smooth(drawn, pieces)

    return { points: this.points, count: this.count, bases: drawn.bases === null ? null : this.bases }
  }

  protected reserve(count: number): void {
    if (this.bases.length >= count) return

    this.points = new Float32Array(count * 2)
    this.bases = new Float32Array(count)
  }

  /** @hot */
  protected add(x: number, y: number, base: number): void {
    this.points[this.count * 2] = x
    this.points[this.count * 2 + 1] = y
    this.bases[this.count] = base
    this.count++
  }

  /** @hot */
  protected step({ points, count, bases }: DrawnPoints): void {
    for (let i = 0; i < count; i++) {
      const y = points[i * 2 + 1]!
      const base = bases === null ? 0 : bases[i]!

      this.add(points[i * 2]!, y, base)
      if (i + 1 < count) this.add(points[i * 2 + 2]!, y, base)
    }
  }

  /** @hot */
  protected smooth({ points, count, bases }: DrawnPoints, pieces: number): void {
    for (let i = 0; i + 1 < count; i++) {
      const start = points[i * 2]!
      const span = points[i * 2 + 2]! - start
      const from = points[i * 2 + 1]!
      const to = points[i * 2 + 3]!
      const leaving = readTangent(points, points, i, count)
      const arriving = readTangent(points, points, i + 1, count)
      const baseFrom = bases === null ? 0 : bases[i]!
      const baseTo = bases === null ? 0 : bases[i + 1]!
      const baseLeaving = bases === null ? 0 : readTangent(points, bases, i, count)
      const baseArriving = bases === null ? 0 : readTangent(points, bases, i + 1, count)

      for (let piece = 0; piece < pieces; piece++) {
        const part = piece / pieces

        this.add(
          start + span * part,
          blend(part, from, leaving * span, to, arriving * span),
          blend(part, baseFrom, baseLeaving * span, baseTo, baseArriving * span),
        )
      }
    }

    this.add(points[count * 2 - 2]!, points[count * 2 - 1]!, bases === null ? 0 : bases[count - 1]!)
  }
}

/** A cubic between two values, given how fast it changes at each. @hot */
// oxlint-disable-next-line max-params -- an object per call would be garbage in a loop that runs per pixel
const blend = (part: number, from: number, leaving: number, to: number, arriving: number): number => {
  const square = part * part
  const cube = square * part

  return (2 * cube - 3 * square + 1) * from + (cube - 2 * square + part) * leaving + (3 * square - 2 * cube) * to + (cube - square) * arriving
}

/** The slope from a point to the next, of values every two places in `points` itself and side by side elsewhere. @hot */
const readSlope = (points: Float32Array, values: Float32Array, i: number): number => {
  const span = points[i * 2 + 2]! - points[i * 2]!
  const rise = values === points ? points[i * 2 + 3]! - points[i * 2 + 1]! : values[i + 1]! - values[i]!

  return span === 0 ? 0 : rise / span
}

/**
 * How fast a smooth curve changes at a point: flat at a peak, and never so fast that it passes a sample (Steffen's method).
 * A gap counts as the end of the line. @hot
 */
const readTangent = (points: Float32Array, values: Float32Array, i: number, count: number): number => {
  const before = i > 0 ? readSlope(points, values, i - 1) : Number.NaN
  const after = i + 1 < count ? readSlope(points, values, i) : Number.NaN

  if (Number.isNaN(before)) return Number.isNaN(after) ? 0 : after

  if (Number.isNaN(after)) return before

  const spanBefore = points[i * 2]! - points[i * 2 - 2]!
  const spanAfter = points[i * 2 + 2]! - points[i * 2]!
  const average = (before * spanAfter + after * spanBefore) / (spanBefore + spanAfter || 1)

  return (Math.sign(before) + Math.sign(after)) * Math.min(Math.abs(before), Math.abs(after), Math.abs(average) / 2)
}
