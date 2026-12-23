import { Axes, Chart, Scatter } from '@plotkit/react'

const COUNT = 50_000

/** A cloud of points around a centre. */
const createCloud = (centerX: number, centerY: number, spread: number) => {
  const x = new Float32Array(COUNT)
  const y = new Float32Array(COUNT)

  for (let i = 0; i < COUNT; i++) {
    const distance = Math.sqrt(-2 * Math.log(1 - Math.random())) * spread
    const angle = Math.random() * Math.PI * 2

    x[i] = centerX + Math.cos(angle) * distance
    y[i] = centerY + Math.sin(angle) * distance * 0.7
  }

  return { x, y }
}

const first = createCloud(35, 40, 9)
const second = createCloud(65, 58, 6)

export default function Example() {
  return (
    <Chart label="A hundred thousand points" x={[0, 100]} y={[0, 100]}>
      <Axes />
      <Scatter data={first} radius={1.6} fill="#257de0" opacity={0.3} />
      <Scatter data={second} radius={1.6} fill="#f47230" opacity={0.3} />
    </Chart>
  )
}
