import { inferno } from '@plotkit/core'
import {
  AxesMark,
  Chart,
  ColorBarMark,
  DensityMark,
  Legend,
  LineMark,
} from '@plotkit/three'

const COUNT = 200_000
const noise = () => Math.random() + Math.random() + Math.random() - 1.5

/** A cloud around a line, how dense it is, and the names of both. */
export default function example(container: HTMLElement) {
  const x = Float32Array.from({ length: COUNT }, () => 50 + noise() * 30)
  const y = x.map(value => value * 0.6 + 10 + noise() * 12)
  const chart = new Chart({ container, label: 'Measured and expected' })

  chart.add(
    new AxesMark({ x: 'Speed (km/h)', y: 'Power (kW)' }),
    new DensityMark({ name: 'Measured', data: { x, y }, ramp: inferno }),
    new LineMark({
      name: 'Expected',
      data: { x: [5, 95], y: [13, 67] },
      stroke: '#38bdf8',
      width: 3,
    }),
    new ColorBarMark({ title: 'Measurements' }),
    new Legend({ place: 'topLeft' }),
  )

  return () => chart.dispose()
}
