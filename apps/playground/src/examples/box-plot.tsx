import { Axes, BoxPlot, Chart } from '@plotkit/react'

const servers = ['Paris', 'Frankfurt', 'Dublin', 'Virginia', 'Tokyo']
const sample = (typical: number, spread: number) =>
  Array.from(
    { length: 300 },
    () =>
      typical +
      spread *
        Math.sqrt(-2 * Math.log(1 - Math.random())) *
        Math.cos(Math.random() * 6.283),
  )

// The quartiles, the whiskers and the outliers are worked out from the values
const latency = [
  sample(18, 4),
  sample(26, 5),
  sample(34, 6),
  sample(92, 9),
  sample(148, 12),
]

export default function Example() {
  return (
    <Chart label="Latency by server" x={servers} interactive={false}>
      <Axes y="Latency (ms)" grid="y" />
      <BoxPlot data={latency} fill="#257de0" />
    </Chart>
  )
}
