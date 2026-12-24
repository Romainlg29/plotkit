import type { Domain, NumberList, Scale, VectorData } from '@plotkit/core'

import type { ColorReader, PlotFrame } from '../PlotFrame.js'
import { ArrowMesh, readSlope } from './ArrowMesh.js'
import { ARROW_PIVOTS, type ArrowOptions, readArrowColorScale, readArrowSwatch, readFullMagnitude } from './arrowOptions.js'
import { placeFraction, placeValue } from './framePosition.js'
import { Mark, type MarkExtent, type NearPart, type PlotPlace, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import type { MarkColorScale, MarkSwatch } from './markColors.js'
import { type ReadableParts, readList } from './readableParts.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `VectorMark`. */
export interface VectorMarkOptions extends ViewedMarkOptions, ArrowOptions, MovingMarkOptions {
  /** Where each arrow stands and how far it goes along x and y. `sampleVectorField` makes it from a field. Read once: pass another object after a change. */
  data: VectorData
}

const SHORTEST_LENGTH = 12
const LONGEST_LENGTH = 48

const findRange = (values: NumberList): Domain | null => {
  let [low, high] = [Infinity, -Infinity]

  for (let i = 0; i < values.length; i++) {
    if (values[i]! < low) low = values[i]!

    if (values[i]! > high) high = values[i]!
  }

  return low <= high ? [low, high] : null
}

/** What was read of the data once. */
interface KnownData {
  readonly data: VectorData
  readonly x: Domain | null
  readonly y: Domain | null
  readonly largest: number
}

/** How far a point is from the line between two others. */
const measureDistance = (point: readonly [number, number], start: readonly [number, number], end: readonly [number, number]): number => {
  const [alongX, alongY] = [end[0] - start[0], end[1] - start[1]]
  const fraction = ((point[0] - start[0]) * alongX + (point[1] - start[1]) * alongY) / (alongX * alongX + alongY * alongY || 1)
  const place = Math.min(1, Math.max(0, fraction))

  return Math.hypot(point[0] - start[0] - alongX * place, point[1] - start[1] - alongY * place)
}

/**
 * An arrow at each of some points: wind, currents, gradients. They point the way a line through the field goes on these axes, and keep
 * their size at any zoom. In a polar plot they turn with x. For the lines of a flow, see `StreamlineMark`.
 *
 * @example
 * ```ts
 * import { sampleVectorField, viridis } from '@plotkit/core'
 * import { AxesMark, Plot, VectorMark } from '@plotkit/three'
 * const data = sampleVectorField((x, y) => [-y, x], { xRange: [-1, 1], yRange: [-1, 1], columns: 16, rows: 16 })
 * const plot = new Plot().add(new AxesMark(), new VectorMark({ data, ramp: viridis }))
 * ```
 */
export class VectorMark extends Mark<VectorMarkOptions> {
  protected readonly mesh = new ArrowMesh()
  protected known: KnownData | null = null
  protected written: readonly unknown[] = []
  /** The length drawn last, for what the pointer is on. */
  protected drawnLength = 0

  constructor(options: VectorMarkOptions) {
    super(options)
    this.add(this.mesh)
  }

  protected override get movingOptions(): MovingNames<VectorMarkOptions> {
    return { data: 'columns' }
  }

  /** The largest magnitude there is. */
  get largestMagnitude(): number {
    return this.readData().largest
  }

  override get swatch(): MarkSwatch {
    return readArrowSwatch(this.options)
  }

  override get colorScale(): MarkColorScale | null {
    return readArrowColorScale(this.options, this.largestMagnitude)
  }

  override readExtent(): MarkExtent {
    const { x, y } = this.readData()

    return { x, y, xPadding: 0.05, yPadding: 0.05 }
  }

  override readParts(): ReadableParts {
    const { x, y, alongX, alongY } = this.options.data

    return readList(x.length, index => {
      const magnitude = this.readMagnitude(index)

      if (!Number.isFinite(x[index]! + y[index]! + magnitude)) return null

      const values = [
        { name: 'magnitude', value: magnitude },
        { name: 'along x', value: alongX[index]! },
        { name: 'along y', value: alongY[index]! },
      ]

      return { x: x[index]!, y: y[index]!, values }
    })
  }

  override findNear({ xPixels, yPixels }: PlotPlace, reach: number, frame: PlotFrame): NearPart | null {
    let nearest: NearPart | null = null

    for (let index = 0; index < this.options.data.x.length; index++) {
      const arrow = this.placeArrow(index, frame)
      const distance = arrow === null ? Infinity : measureDistance([xPixels, yPixels], arrow.tail, arrow.tip)

      if (distance <= (nearest?.distance ?? reach)) nearest = { index, distance }
    }

    return nearest
  }

  override update(frame: PlotFrame): void {
    const { options, largestMagnitude: largest } = this
    const { xView: x = frame.x, yView: y = frame.y, width = 1.5 } = options

    this.writeChanges(x.scale, y.scale, frame.readColor)
    this.drawnLength = options.length ?? this.readUsualLength(frame)
    this.mesh.draw(frame, { x, y }, { options, length: this.drawnLength, width, largest })
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.xView, this.options.yView]
  }

  protected readMagnitude(index: number): number {
    const { alongX, alongY } = this.options.data

    return Math.hypot(alongX[index]!, alongY[index]!)
  }

  protected readData(): KnownData {
    const { data } = this.options

    if (this.known?.data !== data) {
      const lengths = [data.y.length, data.alongX.length, data.alongY.length]
      let largest = 0

      if (lengths.some(length => length !== data.x.length)) {
        throw new Error(`VectorMark: x, y, alongX and alongY need as many numbers each, not ${[data.x.length, ...lengths].join(', ')}.`)
      }

      // A NaN compares false
      for (let index = 0; index < data.x.length; index++) if (this.readMagnitude(index) > largest) largest = this.readMagnitude(index)

      this.known = { data, x: findRange(data.x), y: findRange(data.y), largest }
    }

    return this.known
  }

  protected writeChanges(xScale: Scale, yScale: Scale, readColor: ColorReader): void {
    const { data, fills } = this.options
    const sources = [data, xScale, yScale, fills, fills === undefined ? null : readColor]

    if (sources.every((source, i) => source === this.written[i])) return

    this.written = sources
    this.readData()
    this.mesh.write(data, { x: xScale, y: yScale })
    this.mesh.writeColors(fills, readColor)
  }

  /** About as far as from one arrow to the next, so that they fill the plot and do not cross. */
  protected readUsualLength(frame: PlotFrame): number {
    const { x, y } = this.readData()
    const { xView = frame.x, yView = frame.y, data } = this.options

    if (x === null || y === null) return SHORTEST_LENGTH

    const across = Math.abs(xView.toFraction(x[1]) - xView.toFraction(x[0])) * (frame.right - frame.left)
    const up = Math.abs(yView.toFraction(y[1]) - yView.toFraction(y[0])) * (frame.bottom - frame.top)
    const spacing = Math.sqrt((across * up) / data.x.length)

    return Math.min(LONGEST_LENGTH, Math.max(SHORTEST_LENGTH, spacing || 0))
  }

  /** Where an arrow lies on screen; null for one that is not drawn. */
  protected placeArrow(index: number, frame: PlotFrame): { tail: readonly [number, number]; tip: readonly [number, number] } | null {
    const { data, xView: x = frame.x, yView: y = frame.y, pivot = 'tail' } = this.options
    const magnitude = this.readMagnitude(index)
    const [placeX, placeY] = [data.x[index]!, data.y[index]!]
    const center = placeValue(frame, placeX, placeY, { x, y })

    if (!(magnitude > 0) || !Number.isFinite(center[0] + center[1])) return null

    // A step so short that it is straight on a curved axis and around a centre too
    const step = 1e-4 / magnitude
    const spans = [x.endPosition - x.startPosition, y.endPosition - y.startPosition] as const
    const across = (data.alongX[index]! * readSlope(x.scale, placeX)) / spans[0]
    const up = (data.alongY[index]! * readSlope(y.scale, placeY)) / spans[1]
    const size = Math.hypot(across, up) / magnitude || 1
    const next = placeFraction(frame, x.toFraction(placeX) + (across * step) / size, y.toFraction(placeY) + (up * step) / size)
    const [towardX, towardY] = [next[0] - center[0], next[1] - center[1]]
    const fullMagnitude = readFullMagnitude(this.options, this.largestMagnitude)
    const length = this.drawnLength * (fullMagnitude === null ? 1 : Math.min(1, magnitude / fullMagnitude))
    const scale = length / (Math.hypot(towardX, towardY) || 1)
    const before = ARROW_PIVOTS[pivot]

    return {
      tail: [center[0] - towardX * scale * before, center[1] - towardY * scale * before],
      tip: [center[0] + towardX * scale * (1 - before), center[1] + towardY * scale * (1 - before)],
    }
  }
}
