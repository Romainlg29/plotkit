import { stackLayers } from '@plotkit/core'
import { Axes, Bars, Chart } from '@plotkit/react'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const colors = ['#257de0', '#00b894', '#f47230']
const layers = stackLayers([
  [31, 40, 28, 51, 42, 19, 14],
  [22, 18, 35, 27, 34, 28, 21],
  // Values under zero stack downwards
  [-8, -12, -6, -14, -9, -4, -3],
])

export default function Example() {
  return (
    <Chart label="Sold and returned" x={days} interactive={false}>
      <Axes grid="y" />
      {layers.map((layer, i) => (
        <Bars
          key={colors[i]}
          {...layer}
          fill={colors[i]}
          gap={2}
          cornerRadius={4}
          roundedCorners="all"
        />
      ))}
    </Chart>
  )
}
