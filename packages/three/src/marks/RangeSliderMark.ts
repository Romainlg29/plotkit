import { type AxisView, type ColorChannels, DragRange, type Interaction } from '@plotkit/core'

import { readBoxMaterial } from '../materials/boxMaterial.js'
import { applyPixelFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame } from '../PlotFrame.js'
import { Mark, type MarkOptions, type Subscribable } from './Mark.js'

/** The options of a `RangeSliderMark`. */
export interface RangeSliderMarkOptions extends MarkOptions {
  /** The view it shows and moves: that of the plot with the details. */
  view: AxisView
  /** The axis of this plot that shows the whole of it. Default: `'x'`. */
  axis?: 'x' | 'y'
  /** The colour over what is out of the range. Default: the plot's ink. */
  fill?: string
  /** How much of it. Default: 0.12. */
  opacity?: number
  /** The colour of the edges and their handles. Default: the plot's ink. */
  stroke?: string
}

const FIELDS = [
  { name: 'corners', kind: 'vec4' },
  { name: 'color', kind: 'color' },
] as const

/** In pixels: a handle to take an edge by, and the edge. */
const HANDLE = { width: 8, length: 24, cornerRadius: 4 } as const
const EDGE_WIDTH = 1.5

/** A box along the slider's axis, then across it. */
type SliderBox = readonly [from: number, to: number, acrossFrom: number, acrossTo: number]

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))

/**
 * Shows which part of the data another plot shows, with handles to change it. Put it on a small plot of the same data: drag an
 * edge or the range, press elsewhere to go there, double click to show everything. It replaces the plot's own zoom and pan.
 *
 * @example
 * ```ts
 * import { Chart, LineMark, RangeSliderMark } from '@plotkit/three'
 * const data = [2, 8, 3, 9, 4, 6]
 * const detail = new Chart({ container: document.querySelector<HTMLElement>('#detail')! }).add(new LineMark({ data }))
 * const overview = new Chart({ container: document.querySelector<HTMLElement>('#overview')! })
 * overview.add(new LineMark({ data }), new RangeSliderMark({ view: detail.plot.x }))
 * ```
 */
export class RangeSliderMark extends Mark<RangeSliderMarkOptions> {
  protected readonly range: DragRange
  protected readonly shadeBuffers = new InstanceBuffers(FIELDS)
  protected readonly handleBuffers = new InstanceBuffers(FIELDS)
  protected readonly shades = new PlotMesh(this.shadeBuffers.geometry, readBoxMaterial())
  protected readonly handles = new PlotMesh(this.handleBuffers.geometry, readBoxMaterial())

  constructor(options: RangeSliderMarkOptions) {
    super(options)
    this.range = new DragRange(this.readRangeOptions())
    this.add(this.shades, this.handles)
  }

  override get interactions(): readonly Interaction[] {
    return [this.range]
  }

  override update(frame: PlotFrame): void {
    const { view, axis = 'x', fill = frame.ink, opacity = 0.12, stroke = frame.ink } = this.options
    const { left, right, top, bottom, polar } = frame
    const isAcross = axis === 'x'
    const whole = isAcross ? frame.x : frame.y
    const [low, high] = isAcross ? [left, right] : [top, bottom]
    const [near, far] = isAcross ? [top, bottom] : [left, right]
    const place = (value: number): number => {
      const fraction = whole.toFraction(value)

      return clamp(low + (isAcross ? fraction : 1 - fraction) * (high - low), low, high)
    }
    const first = place(view.start)
    const second = place(view.end)
    const edges = [Math.min(first, second), Math.max(first, second)] as const

    this.shades.visible = polar === null && Number.isFinite(first) && Number.isFinite(second)
    this.handles.visible = this.shades.visible
    if (!this.shades.visible) return

    const middle = (near + far) / 2
    const reach = Math.min(HANDLE.length, (far - near) * 0.6) / 2

    this.writeBoxes(this.shadeBuffers, [
      [low, edges[0], near, far],
      [edges[1], high, near, far],
    ])
    this.writeBoxes(
      this.handleBuffers,
      edges.flatMap((edge): SliderBox[] => {
        // Whole at the ends of the plot, where half of it would be cut
        const line = clamp(edge, low + EDGE_WIDTH / 2, high - EDGE_WIDTH / 2)
        const handle = clamp(edge, low + HANDLE.width / 2, high - HANDLE.width / 2)

        return [
          [line - EDGE_WIDTH / 2, line + EDGE_WIDTH / 2, near, far],
          [handle - HANDLE.width / 2, handle + HANDLE.width / 2, middle - reach, middle + reach],
        ]
      }),
    )
    applyPixelFrame(this.shades, frame)
    applyPixelFrame(this.handles, frame)
    this.paint(this.shades, frame.readColor(fill), opacity)
    this.paint(this.handles, frame.readColor(stroke), 1)
    this.handles.style.x = HANDLE.cornerRadius
  }

  override dispose(): void {
    super.dispose()
    this.shadeBuffers.dispose()
    this.handleBuffers.dispose()
  }

  protected override optionsChanged(): void {
    this.range.setOptions(this.readRangeOptions())
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.view]
  }

  protected readRangeOptions(): { view: AxisView; axis: 'x' | 'y' } {
    return { view: this.options.view, axis: this.options.axis ?? 'x' }
  }

  protected writeBoxes(buffers: InstanceBuffers, boxes: readonly SliderBox[]): void {
    const isAcross = this.options.axis !== 'y'

    buffers
      .floats('corners')
      .set(boxes.flatMap(([from, to, acrossFrom, acrossTo]) => (isAcross ? [from, acrossFrom, to, acrossTo] : [acrossFrom, from, acrossTo, to])))
    buffers.commit(boxes.length)
  }

  protected paint(mesh: PlotMesh, [red, green, blue, alpha]: ColorChannels, opacity: number): void {
    mesh.paint.set(red, green, blue, alpha * opacity)
  }
}
