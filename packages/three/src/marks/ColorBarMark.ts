import { type ColorRamp, type Domain, linearScale, type Scale, type Ticks } from '@plotkit/core'

import { readRampRow } from '../materials/rampAtlas.js'
import { readRampMaterial } from '../materials/rampMaterial.js'
import { applyPixelFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame, PlotMargin } from '../PlotFrame.js'
import { readAtlas } from '../text/GlyphAtlas.js'
import { type PlacedText, TextMesh, type TextStyle } from '../text/TextMesh.js'
import type { AxisEdge } from './AxisMark.js'
import { snapToPixel } from './framePosition.js'
import { Mark, type MarkOptions, type Subscribable } from './Mark.js'
import type { MarkColorScale } from './markColors.js'
import { StrokeMesh } from './StrokeMesh.js'

/** The options of a `ColorBarMark`. */
export interface ColorBarMarkOptions extends MarkOptions, Pick<TextStyle, 'color' | 'font' | 'size' | 'weight'> {
  /** The side of the plot it stands on, outside the axes. Default: `'right'`. */
  edge?: AxisEdge
  /** What the colours measure, with its unit. */
  title?: string
  /** The mark whose colours it explains. Default: the first in the plot that has a ramp. */
  mark?: Mark
  /** In place of the mark's: its colours, the values of the first and last, and how values spread between them. */
  ramp?: ColorRamp
  valueRange?: Domain
  scale?: Scale
  /** About how many ticks. Default: from the bar's length. */
  ticks?: number
  /** Writes a tick's value. Default: the scale's own format. */
  format?: (value: number) => string
  /** How thick the bar is, in pixels. Default: 12. */
  thickness?: number
}

/** Between the axes and the bar. */
const DISTANCE = 12
const TICK_LENGTH = 4
/** Between a tick and its label, and between the labels and the title. */
const GAP = 5
const LINE_OPACITY = 0.45
const LABEL_OPACITY = 0.8
const PIXELS_PER_TICK = { across: 90, up: 48 } as const

/**
 * What the colours of a mark stand for: its ramp beside the plot, with values. It follows the mark, and the plot makes room for it.
 *
 * @example
 * ```ts
 * import { GridData } from '@plotkit/core'
 * import { ColorBarMark, HeatmapMark, Plot } from '@plotkit/three'
 * const data = new GridData({ columns: 2, rows: 2, values: [1, 2, 3, 4] })
 * const plot = new Plot().add(new HeatmapMark({ data }), new ColorBarMark({ title: 'Load (kW)' }))
 * ```
 */
export class ColorBarMark extends Mark<ColorBarMarkOptions> {
  /** It stands beside a plot of any kind. */
  readonly isPlotMark3D = true
  protected readonly buffers = new InstanceBuffers([])
  protected readonly strip = new PlotMesh(this.buffers.geometry, readRampMaterial())
  protected readonly lines = new StrokeMesh()
  protected readonly text = new TextMesh()
  protected shown: MarkColorScale | null = null
  /** From the plot's area to where the axes end. */
  protected offset = 0
  protected labelRoom = 0

  constructor(options: ColorBarMarkOptions = {}) {
    super(options)
    this.buffers.commit(1)
    this.add(this.strip, this.lines, this.text)
  }

  /** Nothing of a 3D plot is on it. @internal */
  findHit(): null {
    return null
  }

  override measureOutside(frame: PlotFrame, margin: PlotMargin): void {
    const { edge = 'right', title, size = 12, thickness = 12 } = this.options

    this.follow()
    if (this.shown === null) return

    this.offset = margin[edge]
    this.labelRoom = this.isUpright ? this.measureLabels(frame, this.shown) : size
    margin[edge] += DISTANCE + thickness + TICK_LENGTH + GAP + this.labelRoom + (title === undefined ? 0 : GAP + size) + GAP
    if (this.isUpright) margin.top = Math.max(margin.top, size / 2)
  }

  override update(frame: PlotFrame): void {
    const { shown } = this

    this.follow()
    for (const child of this.children) child.visible = this.shown !== null

    if (this.shown === null) return

    // Longer labels need a wider margin, which moves everything
    if (shown === null || (this.isUpright && this.measureLabels(frame, this.shown) > this.labelRoom)) this.host?.invalidate()

    this.draw(frame, this.shown)
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
    this.lines.dispose()
    this.text.dispose()
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.shown?.source]
  }

  protected get isUpright(): boolean {
    const { edge = 'right' } = this.options

    return edge === 'left' || edge === 'right'
  }

  /** Reads what the mark's colours stand for now, and from then on hears of its changes. */
  protected follow(): void {
    const { ramp, valueRange, scale } = this.options
    // With colours and values of its own it is about no mark, and its scale is not one's either
    const found = ramp !== undefined && valueRange !== undefined ? null : this.findColorScale()
    const colors = ramp ?? found?.ramp
    const range = valueRange ?? found?.range

    if (colors === undefined || range === undefined) this.shown = null
    else {
      this.shown = { ramp: colors, range, scale: scale ?? found?.scale ?? linearScale, ...(found?.source !== undefined && { source: found.source }) }
    }

    this.watchSources()
  }

  protected findColorScale(): MarkColorScale | null {
    const { mark } = this.options

    if (mark !== undefined) return mark.colorScale

    for (const sibling of this.parent?.children ?? []) {
      const colorScale = sibling instanceof Mark && sibling.visible ? sibling.colorScale : null

      if (colorScale !== null) return colorScale
    }

    return null
  }

  protected readTicks(frame: PlotFrame, { range, scale = linearScale }: MarkColorScale): Ticks {
    const { ticks, format } = this.options
    const count = ticks ?? (this.isUpright ? (frame.bottom - frame.top) / PIXELS_PER_TICK.up : (frame.right - frame.left) / PIXELS_PER_TICK.across)
    const [low, high] = [Math.min(...range), Math.max(...range)]
    const found = scale.ticks(low, high, Math.max(2, Math.round(count)))

    return { values: found.values.filter(value => value >= low && value <= high), format: format ?? found.format }
  }

  protected measureLabels(frame: PlotFrame, colorScale: MarkColorScale): number {
    const { size = 12, font = frame.font, weight } = this.options
    const { values, format } = this.readTicks(frame, colorScale)
    const atlas = readAtlas(frame.pixelRatio)

    return Math.max(0, ...values.map(value => atlas.measure(format(value), weight === undefined ? font : `${weight} ${font}`, size)))
  }

  protected draw(frame: PlotFrame, colorScale: MarkColorScale): void {
    const { edge = 'right', thickness = 12, color } = this.options
    const { strip, isUpright } = this
    const outwards = edge === 'right' || edge === 'bottom' ? 1 : -1
    const near = Math.round(frame[edge] + outwards * (this.offset + DISTANCE))
    const far = near + outwards * thickness
    const [from, to] = isUpright ? [frame.bottom, frame.top] : [frame.left, frame.right]
    const ticks = this.readTicks(frame, colorScale)
    const places = ticks.values.map(value => from + placeOnRamp(value, colorScale) * (to - from))
    const ends = places.flatMap(place => {
      const at = snapToPixel(place, frame.pixelRatio)

      return isUpright ? [far, at, far + outwards * TICK_LENGTH, at] : [at, far, at, far + outwards * TICK_LENGTH]
    })

    applyPixelFrame(strip, frame)
    if (isUpright) strip.style.set(Math.min(near, far), frame.top, Math.max(near, far), frame.bottom)
    else strip.style.set(frame.left, Math.min(near, far), frame.right, Math.max(near, far))

    strip.detail.set(readRampRow(colorScale.ramp), isUpright ? 1 : 0, 0, 0)
    this.lines.drawPixelLines(ends, { width: 1, opacity: LINE_OPACITY, ...(color !== undefined && { stroke: color }) }, frame)
    // It stands outside the area its plot's data is kept in
    for (const mesh of [strip, this.lines]) mesh.clip.set(0, 0, frame.width, frame.height)

    this.text.write(this.listTexts(frame, { places, ticks, start: far + outwards * (TICK_LENGTH + GAP), outwards }), frame)
  }

  protected listTexts(
    frame: PlotFrame,
    { places, ticks, start, outwards }: { places: readonly number[]; ticks: Ticks; start: number; outwards: 1 | -1 },
  ): PlacedText[] {
    const { title, size = 12, color, font, weight = 400 } = this.options
    const { isUpright } = this
    const style = { size, weight, ...(color !== undefined && { color }), ...(font !== undefined && { font }) }
    const besideBar = isUpright ? ({ align: outwards === 1 ? 'left' : 'right' } as const) : ({ baseline: outwards === 1 ? 'top' : 'alphabetic' } as const)
    const texts: PlacedText[] = places.map((place, i) => ({
      ...style,
      ...besideBar,
      opacity: LABEL_OPACITY,
      text: ticks.format(ticks.values[i]!),
      x: isUpright ? start : place,
      y: isUpright ? place : start,
    }))

    if (title === undefined) return texts

    const beyond = start + outwards * (this.labelRoom + GAP)

    if (isUpright) {
      texts.push({ ...style, weight: 500, text: title, x: beyond + (outwards * size) / 2, y: (frame.top + frame.bottom) / 2, angle: -Math.PI / 2 })
    } else texts.push({ ...style, ...besideBar, weight: 500, text: title, x: (frame.left + frame.right) / 2, y: beyond })

    return texts
  }
}

/** How far along the ramp a value is, from 0 to 1. */
const placeOnRamp = (value: number, { range, scale = linearScale }: MarkColorScale): number => {
  const start = scale.forward(range[0])
  const length = scale.forward(range[1]) - start

  return length === 0 ? 0.5 : (scale.forward(value) - start) / length
}
