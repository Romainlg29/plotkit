import { AxesMark, Chart, CrosshairMark, LineMark } from '@plotkit/three'

const values = Float32Array.from(
  { length: 1_000_000 },
  (_value, i) =>
    Math.sin(i / 40_000) + 0.4 * Math.sin(i / 900) + (Math.random() - 0.5) * 0.3,
)

/** Called with the element to draw in. What it returns takes the chart away. */
export default function draw(container: HTMLElement) {
  const chart = new Chart({ container, label: 'A million samples' })

  chart.add(
    new AxesMark({ x: 'Sample', y: 'Amplitude' }),
    new LineMark({ data: values, stroke: '#257de0' }),
    new CrosshairMark({ lines: 'x' }),
  )

  return () => chart.dispose()
}
