import { SampleSeries } from '@plotkit/core'
import { Anchor, AxesMark, Chart, CrosshairMark, LineMark, Tooltip } from '@plotkit/three'

const load = new SampleSeries({
  y: Float32Array.from(
    { length: 289 },
    (_value, i) => 45 + 28 * Math.sin((i - 40) / 23) + 5 * Math.sin(i / 3),
  ),
  step: 1 / 6,
})

const createButton = (chart: Chart) => {
  const button = document.createElement('button')

  button.type = 'button'
  button.textContent = 'Zoom on the peak'
  button.addEventListener('click', () => chart.plot.x.setRange(8, 18))

  return button
}

export default function draw(container: HTMLElement) {
  const chart = new Chart({ container, label: 'Load over two days', y: [0, 100] })

  chart.add(
    new AxesMark({ x: 'Time (h)', y: 'Load (%)' }),
    new LineMark({ data: load, stroke: '#257de0', width: 2 }),
    new CrosshairMark({ lines: 'x' }),
    // HTML at a value: it stays there while the view moves
    new Anchor({ x: 12.7, y: 90, content: createButton(chart) }),
    // HTML at the pointer
    new Tooltip({
      className: 'tooltip',
      content: ({ x }) => {
        const index = load.findNearest(x)

        return index === null
          ? null
          : `${load.getY(index).toFixed(1)} % at ${load.getX(index).toFixed(1)} h`
      },
    }),
  )

  return () => chart.dispose()
}
