import { SampleSeries } from '@plotkit/core'
import { AxesMark, Chart, LineMark } from '@plotkit/three'

const SECONDS_SHOWN = 10

export default function draw(container: HTMLElement) {
  const series = new SampleSeries({ capacity: 5000 })
  const chart = new Chart({
    container,
    label: 'A stream',
    x: { domain: [0, SECONDS_SHOWN], clamp: false },
    y: [-1.5, 1.5],
    interactive: false,
  })

  chart.add(
    new AxesMark({ x: 'Time (s)' }),
    new LineMark({ data: series, stroke: '#00b894', width: 2 }),
  )

  const started = performance.now()
  const timer = setInterval(() => {
    const seconds = (performance.now() - started) / 1000

    // Appending is all it takes: the chart draws at the next frame
    series.append(seconds, Math.sin(seconds * 2) + 0.3 * Math.sin(seconds * 11))
    if (seconds > SECONDS_SHOWN) chart.plot.x.setRange(seconds - SECONDS_SHOWN, seconds)
  }, 16)

  return () => {
    clearInterval(timer)
    chart.dispose()
  }
}
