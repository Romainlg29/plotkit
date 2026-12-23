import { Area, Axes, Chart, Line } from '@plotkit/react'

const hours = Array.from({ length: 73 }, (_value, hour) => hour)
const forecast = hours.map(hour => 14 + 6 * Math.sin((hour - 9) / 3.82) + hour / 24)
const low = forecast.map((value, hour) => value - 0.5 - hour / 24)
const high = forecast.map((value, hour) => value + 0.5 + hour / 18)

export default function Example() {
  return (
    <Chart label="A forecast and how far off it may be">
      <Axes x="Hours from now" y={{ format: value => `${value} °C` }} />
      <Area data={high} base={low} fill="#257de0" opacity={0.22} curve="smooth" />
      <Line data={forecast} stroke="#257de0" width={2.5} curve="smooth" />
    </Chart>
  )
}
