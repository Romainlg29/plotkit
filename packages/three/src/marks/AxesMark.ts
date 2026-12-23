import { AxisMark, type AxisMarkOptions } from './AxisMark.js'
import { CompositeMark } from './CompositeMark.js'
import { GridMark, type GridMarkOptions } from './GridMark.js'
import type { MarkOptions } from './Mark.js'

/** The options of an `AxesMark`. */
export interface AxesMarkOptions extends MarkOptions {
  /** The axis at the bottom: its title, or its options. */
  x?: string | Omit<AxisMarkOptions, 'edge' | 'layer'>
  /** The axis on the left: its title, or its options. */
  y?: string | Omit<AxisMarkOptions, 'edge' | 'layer'>
  /** Which values have a line behind the data. Default: `'both'`. */
  grid?: 'both' | 'x' | 'y' | 'none'
}

const readAxis = (axis: AxesMarkOptions['x'] = {}): Omit<AxisMarkOptions, 'edge'> => (typeof axis === 'string' ? { title: axis } : axis)

/**
 * What most charts stand on: a grid, an axis at the bottom and one on the left. Add it first, behind the data. For any other
 * arrangement, use `GridMark` and `AxisMark` themselves.
 *
 * @example
 * ```ts
 * import { AxesMark, Plot } from '@plotkit/three'
 * const plot = new Plot({ x: [0, 24], y: [0, 1] })
 * plot.add(new AxesMark({ x: 'Time (h)', y: { title: 'Load', format: value => `${value * 100}%` }, grid: 'y' }))
 * ```
 */
export class AxesMark extends CompositeMark<AxesMarkOptions> {
  protected readonly grid = new GridMark()
  protected readonly bottom = new AxisMark({ edge: 'bottom' })
  protected readonly left = new AxisMark({ edge: 'left' })
  protected readonly given = { bottom: {} as object, left: {} as object }

  constructor(options: AxesMarkOptions = {}) {
    super(options)
    this.compose(this.grid, this.bottom, this.left)
  }

  protected override optionsChanged(): void {
    const { x, y, grid = 'both' } = this.options

    this.grid.visible = grid !== 'none'
    this.grid.setOptions({ lines: grid === 'none' ? undefined : grid } as GridMarkOptions)
    this.given.bottom = replaceOptions(this.bottom, this.given.bottom, readAxis(x))
    this.given.left = replaceOptions(this.left, this.given.left, readAxis(y))
  }
}

/** Gives an axis its new options and takes back those it no longer has. */
const replaceOptions = (axis: AxisMark, previous: object, next: Omit<AxisMarkOptions, 'edge'>): object => {
  const dropped = Object.fromEntries(Object.keys(previous).map(name => [name, undefined]))

  axis.setOptions({ ...dropped, ...next })

  return next
}
