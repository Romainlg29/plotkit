import { type ColorRamp, createRampTable, type Domain, type GridData, linearTicks, traceContour } from '@plotkit/core'

import { applyFrame } from '../nodes/applyFrame.js'
import type { PlotFrame } from '../PlotFrame.js'
import { Mark, type MarkExtent, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { StrokeMesh, type StrokeStyle } from './StrokeMesh.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from './markColors.js'
import type { MovingMarkOptions, MovingNames } from '../transitions/OptionMotion.js'

/** The options of a `ContourMark`. */
export interface ContourMarkOptions extends ViewedMarkOptions, Omit<StrokeStyle, 'dash' | 'dashOffset'>, MovingMarkOptions {
  data: GridData
  /** The x from the left edge of the first column to the right edge of the last, as a heatmap of the same grid. Default: a unit each. */
  xRange?: Domain
  /** The y from the bottom edge of the first row to the top edge of the last. Default: a unit each. */
  yRange?: Domain
  /** The values to draw a line at, or about how many round ones. Default: 8. */
  levels?: number | readonly number[]
  /** Colours each line by its value, in place of `stroke`. */
  ramp?: ColorRamp
}

/**
 * Lines through equal values of a grid, as the heights on a map. Draw them over a `HeatmapMark` of the same grid, or alone.
 * They are traced again whenever the grid changes: for one that scrolls at every frame, use the heatmap. For linear scales.
 *
 * @example
 * ```ts
 * import { GridData } from '@plotkit/core'
 * import { ContourMark, Plot } from '@plotkit/three'
 * const data = new GridData({ columns: 3, rows: 3, values: [0, 1, 0, 1, 4, 1, 0, 1, 0] })
 * const plot = new Plot({ x: [0, 3], y: [0, 3] }).add(new ContourMark({ data, levels: [1, 2, 3] }))
 * ```
 */
export class ContourMark extends Mark<ContourMarkOptions> {
  protected lines: { mesh: StrokeMesh; color: string | undefined }[] = []
  protected traced: { data: GridData; version: number; rows: number } | null = null

  protected override get movingOptions(): MovingNames<ContourMarkOptions> {
    return { data: 'grid' }
  }

  override readExtent(): MarkExtent {
    const { data, xRange = [0, data.columns], yRange = [0, data.rows] } = this.options

    return { x: xRange, y: yRange, yPadding: 0 }
  }

  override get swatch(): MarkSwatch {
    const { ramp, stroke } = this.options

    return { shape: 'line', color: ramp === undefined ? stroke : createRampSwatch(ramp) }
  }

  override get colorScale(): MarkColorScale | null {
    const { ramp, data } = this.options

    return ramp === undefined ? null : { ramp, range: data.readRange() ?? [0, 1], source: data }
  }

  override update(frame: PlotFrame): void {
    const { data, xRange = [0, data.columns], yRange = [0, data.rows], xView: x = frame.x, yView: y = frame.y } = this.options
    const { traced } = this

    if (traced?.data !== data || traced.version !== data.version || traced.rows !== data.appendedRows) this.trace(xRange, yRange)

    for (const { mesh, color } of this.lines) {
      mesh.setStyle(color === undefined ? this.options : { ...this.options, stroke: color }, frame)
      applyFrame(mesh, frame, { x, y, originX: xRange[0], originY: yRange[0] })
    }
  }

  override dispose(): void {
    super.dispose()
    this.clearLines()
  }

  protected override optionsChanged(): void {
    this.traced = null
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.options.data, this.options.xView, this.options.yView]
  }

  protected clearLines(): void {
    for (const { mesh } of this.lines) {
      this.remove(mesh)
      mesh.dispose()
    }

    this.lines = []
  }

  protected listLevels(range: Domain | null): readonly number[] {
    const { levels = 8 } = this.options

    if (typeof levels !== 'number') return levels

    return range === null ? [] : linearTicks(range[0], range[1], levels).values
  }

  protected trace(xRange: Domain, yRange: Domain): void {
    const { data, ramp } = this.options
    const range = data.readRange()
    const table = ramp === undefined ? null : createRampTable(ramp)
    const columnWidth = (xRange[1] - xRange[0]) / data.columns
    const rowHeight = (yRange[1] - yRange[0]) / data.rows

    this.traced = { data, version: data.version, rows: data.appendedRows }
    this.clearLines()
    for (const level of this.listLevels(range)) {
      // A value stands in the middle of its cell
      const ends = traceContour(data, level).map((place, i) => (place + 0.5) * (i % 2 === 0 ? columnWidth : rowHeight))
      const mesh = new StrokeMesh()

      mesh.writeSeparateLines(ends)
      mesh.renderOrder = this.renderOrder
      this.add(mesh)
      this.lines.push({ mesh, color: readRampColor(table, range === null ? 0 : (level - range[0]) / (range[1] - range[0] || 1)) })
    }
  }
}

/** The colour of a table of RGBA bytes at a fraction of its length. */
const readRampColor = (table: Uint8Array | null, fraction: number): string | undefined => {
  if (table === null) return undefined

  const first = Math.round(Math.min(1, Math.max(0, fraction)) * (table.length / 4 - 1)) * 4

  return `rgb(${table[first]!}, ${table[first + 1]!}, ${table[first + 2]!})`
}
