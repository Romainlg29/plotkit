import { AxisMark, GridMark, LineMark, Mark, type MarkOptions, Plot, PlotCanvas, type PlotFrame, ScatterMark } from '@plotkit/three'

interface Measurement {
  x: number
  y: number
  error: number
}

interface ErrorBarMarkOptions extends MarkOptions {
  data: readonly Measurement[]
  color: string
}

/** A mark made of two others: a line in separate pieces for the bars, and a scatter for the values. */
class ErrorBarMark extends Mark<ErrorBarMarkOptions> {
  protected readonly bars: LineMark
  protected readonly values: ScatterMark

  constructor(options: ErrorBarMarkOptions) {
    super(options)
    const { data, color } = options

    this.bars = new LineMark({
      // A NaN ends each piece
      data: { x: data.flatMap(({ x }) => [x, x, x]), y: data.flatMap(({ y, error }) => [y - error, y + error, Number.NaN]) },
      stroke: color,
      width: 2,
      opacity: 0.6,
    })
    this.values = new ScatterMark({ data: { x: data.map(({ x }) => x), y: data.map(({ y }) => y) }, fill: color, radius: 5 })
    this.add(this.bars, this.values)
  }

  override update(frame: PlotFrame): void {
    this.bars.update(frame)
    this.values.update(frame)
  }

  override dispose(): void {
    super.dispose()
    this.bars.dispose()
    this.values.dispose()
  }
}

const DATA = Array.from({ length: 16 }, (_empty, i) => ({ x: i + 1, y: 20 + i * 3.4 + 7 * Math.sin(i * 1.7), error: 4 + 3 * Math.abs(Math.cos(i * 2.1)) }))

/** Puts the chart in an element. Returns what takes it away again. */
export const mount = (container: HTMLElement): (() => void) => {
  const plot = new Plot({ x: [0, 17], y: [0, 100], gestures: { wheel: 'with-control' } })
  const canvas = new PlotCanvas({ container, label: 'Measurements with their error' })

  plot.add(new GridMark(), new ErrorBarMark({ data: DATA, color: 'var(--series-1)' }), new AxisMark({ edge: 'bottom' }), new AxisMark({ edge: 'left' }))
  canvas.add(plot)

  return () => canvas.dispose()
}
