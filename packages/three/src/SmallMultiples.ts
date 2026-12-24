import { Cursor, type DataGroup, type GroupKey, type SampleColumns, splitBy } from '@plotkit/core'

import { TitleMark, type TitleMarkOptions } from './marks/TitleMark.js'
import { Plot, type PlotOptions } from './Plot.js'
import { PlotCanvas, type PlotCanvasOptions } from './PlotCanvas.js'
import { PlotGrid, type PlotGridOptions } from './PlotGrid.js'

/** What small multiples are drawn from: rows and the field that tells them apart, or lists and a list of names. */
export type SplitData<Data> = Data extends readonly (infer Row extends object)[]
  ? { data: Data; by: GroupKey<Row> }
  : { data: Data; by: ArrayLike<string | number> }

/** The data of one of the plots. */
export type PanelGroup<Data> = DataGroup<Data extends readonly (infer Row)[] ? readonly Row[] : { readonly [Name in keyof Data]: Float64Array }>

/** What `SmallMultiples` have in common, whatever draws them. */
export interface SmallMultiplesLayout extends Pick<PlotGridOptions, 'columns' | 'gap'>, Omit<PlotOptions, 'region'> {
  /** Which plots there are, in their order. Default: one per name, in the order they come. */
  names?: readonly string[]
  /** The axes that all plots have in common, and that zoom together. The others fit each its own data. Default: `'both'`. */
  shared?: 'both' | 'x' | 'y' | 'none'
  /** How the name over each plot is written; false for none. */
  title?: false | Omit<TitleMarkOptions, 'text'>
}

/** The options of `SmallMultiples`. */
export type SmallMultiplesOptions<Data> = SplitData<Data> &
  SmallMultiplesLayout &
  PlotCanvasOptions & {
    /** Adds the marks of one plot. */
    draw: (plot: Plot, group: PanelGroup<Data>) => void
  }

/**
 * About as many columns as rows.
 *
 * @example
 *
 * @internal
 */
export const countColumns = (count: number): number => Math.max(1, Math.ceil(Math.sqrt(count)))

/**
 * Whether the plots have an axis in common.
 *
 * @example
 *
 * @internal
 */
export const sharesAxis = (shared: SmallMultiplesLayout['shared'] = 'both', axis: 'x' | 'y'): boolean => shared === 'both' || shared === axis

/**
 * A plot for each group of one data set, side by side on one canvas, with axes in common: easier to compare than ten lines in one plot.
 * Pointing at one points at all of them.
 *
 * @example
 * ```ts
 * import { AxesMark, LineMark, SmallMultiples } from '@plotkit/three'
 * import { pickColumns } from '@plotkit/core'
 * const rows = [{ city: 'Brest', day: 1, load: 12 }, { city: 'Brest', day: 2, load: 14 }, { city: 'Lyon', day: 1, load: 18 }]
 * const multiples = new SmallMultiples({
 *   container: document.querySelector<HTMLElement>('#chart')!,
 *   data: rows,
 *   by: 'city',
 *   draw: (plot, { data }) => plot.add(new AxesMark({ x: 'Day' }), new LineMark({ data: pickColumns(data, { x: 'day', y: 'load' }) })),
 * })
 * ```
 */
export class SmallMultiples<Data extends readonly object[] | SampleColumns> {
  readonly canvas: PlotCanvas
  readonly grid: PlotGrid
  /** By the name of its group. */
  readonly plots: ReadonlyMap<string, Plot>

  constructor(options: SmallMultiplesOptions<Data>) {
    const { data, by, names, draw, columns, gap, shared, title, container: _container, label: _label, ...plotOptions } = options
    const groups = splitBy(data as readonly object[], by as GroupKey<object>, names && { names }) as unknown as PanelGroup<Data>[]
    // One plot makes the shared views from the options, and the others take them
    const sample = new Plot(plotOptions)
    const views = { ...(sharesAxis(shared, 'x') && { x: sample.x }), ...(sharesAxis(shared, 'y') && { y: sample.y }) }
    const cursor = new Cursor()

    this.grid = new PlotGrid({ columns: columns ?? countColumns(groups.length), ...(gap !== undefined && { gap }) })
    this.canvas = new PlotCanvas(options)
    this.plots = new Map(groups.map((group, i) => [group.name, new Plot({ cursor, ...plotOptions, ...views, region: this.grid.cell(i) })]))
    for (const group of groups) {
      const plot = this.plots.get(group.name)!

      if (title !== false) plot.add(new TitleMark({ ...title, text: group.name }))

      draw(plot, group)
    }

    sample.dispose()
    this.canvas.add(...this.plots.values())
  }

  /** Takes the plots off the page and frees what they hold. */
  dispose(): void {
    this.canvas.dispose()
  }
}
