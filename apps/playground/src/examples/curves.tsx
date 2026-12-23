import { Area, Axes, Chart, Line, Scatter } from '@plotkit/react'

const orders = [2, 6, 3, 9, 4, 7, 5]

// Change the curve: 'linear', 'step' or 'smooth'
const curve = 'smooth'

export default function Example() {
  return (
    <Chart label="Orders over a week" y={[0, 10]}>
      <Axes grid="y" />
      <Area data={orders} fill="#257de0" opacity={0.35} baseOpacity={0} curve={curve} />
      <Line data={orders} stroke="#257de0" width={3} curve={curve} />
      <Scatter data={orders} fill="#257de0" stroke="white" strokeWidth={2} radius={6} />
    </Chart>
  )
}
