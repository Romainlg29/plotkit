import { createHistogram } from '@plotkit/core'
import { Axes, Bars, Chart, Rule } from '@plotkit/react'

const response = Float32Array.from(
  { length: 20_000 },
  () => 120 + 40 * Math.sqrt(-2 * Math.log(1 - Math.random())) * (0.6 + Math.random()),
)
const histogram = createHistogram(response, { bins: 60 })
const mean = response.reduce((sum, value) => sum + value, 0) / response.length

export default function Example() {
  return (
    <Chart label="How long 20,000 requests took">
      <Axes x="Response time (ms)" y="Requests" grid="y" />
      <Bars
        data={histogram}
        barWidth={histogram.binWidth}
        gap={1}
        cornerRadius={2}
        fill="#257de0"
      />
      <Rule x={mean} stroke="#f47230" width={2} dash={[6, 4]} />
    </Chart>
  )
}
