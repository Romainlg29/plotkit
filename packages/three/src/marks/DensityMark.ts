import { type ColorRamp, DensityGrid, type Domain, EMPTY_CELL, GridData, logarithmicScale, type SampleData, type Scale, viridis } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { HeatmapMark } from './HeatmapMark.js'
import type { MarkExtent, ViewedMarkOptions } from './Mark.js'
import { createRampSwatch, type MarkColorScale, type MarkSwatch } from './markColors.js'
import { SeriesMark } from './SeriesMark.js'

/** The options of a `DensityMark`. */
export interface DensityMarkOptions extends ViewedMarkOptions {
  /** The samples, in any order. Arrays are read in place; a NaN leaves its sample out. */
  data: SampleData
  /** About how wide and high a cell is, in pixels: a zoom counts again before they look much larger or smaller. Default: 2. */
  cellSize?: number
  /** From the colour of the fewest samples in a cell to that of the most. Cells without any stay empty. Default: `viridis`. */
  ramp?: ColorRamp
  /** How many samples in a cell have the ramp's first and last colours. Default: 1 and the most there are around the view. */
  valueRange?: Domain
  /** How counts spread along the ramp. Default: `logarithmicScale`, which shows single samples next to thousands. */
  scale?: Scale
  /** Default: 1. */
  opacity?: number
}

/** Counts below this have their place on the scale worked out once: most cells have few samples. */
const KNOWN_COUNTS = 1024

/**
 * How many samples there are in each place, as colours: for a scatter so dense that its points hide each other. A pan and
 * most of a zoom count nothing again, whatever the number of samples. For cartesian plots.
 *
 * @example
 * ```ts
 * import { inferno } from '@plotkit/core'
 * import { AxesMark, DensityMark, Plot } from '@plotkit/three'
 * const noise = () => Math.random() + Math.random() + Math.random()
 * const data = { x: Float32Array.from({ length: 1e6 }, noise), y: Float32Array.from({ length: 1e6 }, noise) }
 * const plot = new Plot().add(new AxesMark(), new DensityMark({ data, ramp: inferno }))
 * ```
 */
export class DensityMark extends SeriesMark<DensityMarkOptions> {
  protected readonly density = new DensityGrid()
  protected grid = new GridData({ columns: 1, rows: 1 })
  /** It draws the counts, and is in no plot of its own: nothing it does asks for a frame. */
  protected readonly heatmap = new HeatmapMark({ data: this.grid })
  protected readonly places = new Float32Array(KNOWN_COUNTS)
  protected placesScale: Scale | null = null

  constructor(options: DensityMarkOptions) {
    super(options)
    this.add(this.heatmap)
  }

  override readExtent(): MarkExtent {
    return { ...super.readExtent(), xPadding: 0.03 }
  }

  /** How many samples are in the cell at an x and a y, for a tooltip. */
  readCount(x: number, y: number): number {
    return this.density.getCount(x, y)
  }

  /** The counts that the ramp's first and last colours stand for. */
  get valueRange(): Domain {
    return this.options.valueRange ?? [1, Math.max(1, this.density.largest)]
  }

  override get swatch(): MarkSwatch {
    return { shape: 'box', color: createRampSwatch(this.options.ramp ?? viridis) }
  }

  override get colorScale(): MarkColorScale {
    const { ramp = viridis, scale = logarithmicScale } = this.options

    return { ramp, range: this.valueRange, scale, source: this.grid }
  }

  override update(frame: PlotFrame): void {
    const { density, heatmap, series, options } = this
    const { xView: x = frame.x, yView: y = frame.y, cellSize = 2, scale = logarithmicScale, ramp, opacity } = options
    const [width, height] = [frame.right - frame.left, frame.bottom - frame.top]

    heatmap.visible = width > 0 && height > 0 && series.length > 0
    if (!heatmap.visible) return

    if (density.update({ series, x, y, width, height, cellSize }) || scale !== this.placesScale) this.writeCells(scale)

    const { originX, originY, cellWidth, cellHeight, columns, rows } = density
    const [fewest, most] = this.valueRange

    heatmap.setOptions({
      xView: x,
      yView: y,
      data: this.grid,
      // A heatmap takes positions on the scales' lines as they are, so this works on any scale
      xRange: [originX, originX + cellWidth * columns],
      yRange: [originY, originY + cellHeight * rows],
      valueRange: [scale.forward(fewest), scale.forward(most)],
      ...(ramp !== undefined && { ramp }),
      ...(opacity !== undefined && { opacity }),
    })
    heatmap.update(frame)
  }

  override dispose(): void {
    super.dispose()
    this.heatmap.dispose()
  }

  /** @hot */
  protected writeCells(scale: Scale): void {
    const { places, grid: previous } = this
    const { counts, columns, rows } = this.density

    if (scale !== this.placesScale) for (let count = 0; count < KNOWN_COUNTS; count++) places[count] = scale.forward(count)

    this.placesScale = scale
    this.resizeGrid(columns, rows)
    const { values } = this.grid

    for (let cell = 0; cell < counts.length; cell++) {
      const count = counts[cell]!

      if (count === 0) values[cell] = EMPTY_CELL
      else values[cell] = count < KNOWN_COUNTS ? places[count]! : scale.forward(count)
    }

    this.grid.touch()
    // A colour bar may still follow the one replaced
    if (previous !== this.grid) previous.touch()
  }

  protected resizeGrid(columns: number, rows: number): void {
    if (this.grid.columns !== columns || this.grid.rows !== rows) this.grid = new GridData({ columns, rows })
  }
}
