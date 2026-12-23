import { stackLayers } from '@plotkit/core'
import { Area, Axes, Chart, Line } from '@plotkit/react'

const months = Array.from({ length: 24 }, (_value, month) => month)
const solar = months.map(month => 30 + month + 22 * Math.sin(month / 1.91 - 1.6))
const wind = months.map(month => 40 + month * 1.5 + 12 * Math.cos(month / 1.91))
const water = months.map(month => 25 + 6 * Math.sin(month / 1.91))

const colors = ['#257de0', '#00b894', '#f4a930']
const layers = stackLayers([water, wind, solar])

export default function Example() {
  return (
    <Chart label="Energy by source">
      <Axes x="Month" y="GWh" grid="y" />
      {layers.map(({ data, base }, i) => (
        <Area
          key={colors[i]}
          data={data}
          base={base}
          fill={colors[i]}
          opacity={0.65}
          curve="smooth"
        />
      ))}
      {layers.map(({ data }, i) => (
        <Line key={colors[i]} data={data} stroke={colors[i]} width={2} curve="smooth" />
      ))}
    </Chart>
  )
}
