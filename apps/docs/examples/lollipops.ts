import { AxesMark, Chart, CompositeMark, type MarkOptions, ScatterMark, SegmentMark } from '@plotkit/three'

interface LollipopMarkOptions extends MarkOptions {
  data: readonly number[]
  color: string
}

/** A chart type of its own, made of two marks. They follow the view and are disposed with it. */
class LollipopMark extends CompositeMark<LollipopMarkOptions> {
  protected readonly stems = new SegmentMark({ data: { x: [], y: [] } })
  protected readonly heads = new ScatterMark({ data: [] })

  constructor(options: LollipopMarkOptions) {
    super(options)
    this.compose(this.stems, this.heads)
  }

  protected override optionsChanged(): void {
    const { data, color } = this.options
    const x = data.map((_value, i) => i)

    this.stems.setOptions({ data: { x, y: data.map(() => 0), toY: data }, stroke: color, width: 3, opacity: 0.6 })
    this.heads.setOptions({ data: { x, y: data }, fill: color, radius: 8 })
  }
}

const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Puts the chart in an element. Returns what takes it away again. */
export const mount = (container: HTMLElement): (() => void) => {
  const chart = new Chart({ container, label: 'Deliveries a day', x: NAMES, interactive: false })

  chart.add(new AxesMark({ grid: 'y' }), new LollipopMark({ data: [14, 22, 18, 31, 27, 9, 5], color: 'var(--series-1)' }))

  return () => chart.dispose()
}
