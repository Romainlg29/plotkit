import {
  AxesMark,
  Chart,
  CompositeMark,
  type MarkOptions,
  ScatterMark,
  SegmentMark,
} from '@plotkit/three'

interface LollipopOptions extends MarkOptions {
  data: number[]
  color: string
}

/** A chart type of your own, made of two marks. `<Lollipop>` in React is one more line: createMarkComponent. */
class LollipopMark extends CompositeMark<LollipopOptions> {
  protected readonly stems = new SegmentMark({ data: { x: [], y: [] } })
  protected readonly heads = new ScatterMark({ data: [] })

  constructor(options: LollipopOptions) {
    super(options)
    this.compose(this.stems, this.heads)
  }

  protected override optionsChanged(): void {
    const { data, color } = this.options
    const x = data.map((_value, i) => i)

    this.stems.setOptions({
      data: { x, y: data.map(() => 0), toY: data },
      stroke: color,
      width: 3,
    })
    this.heads.setOptions({ data: { x, y: data }, fill: color, radius: 10 })
  }
}

export default function draw(container: HTMLElement) {
  const chart = new Chart({
    container,
    label: 'A mark of your own',
    x: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    interactive: false,
  })

  chart.add(
    new AxesMark({ grid: 'y' }),
    new LollipopMark({ data: [4, 7, 5, 9, 6], color: '#8b5cf6' }),
  )

  return () => chart.dispose()
}
