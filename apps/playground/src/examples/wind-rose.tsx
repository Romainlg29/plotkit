import { stackLayers } from '@plotkit/core'
import { Bars, Chart, Grid, PolarAxis } from '@plotkit/react'

const directions = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
]
const hoursFrom = (scale: number, turn: number) =>
  directions.map((_name, i) => scale * (1.3 + Math.cos(((i - turn) / 16) * Math.PI * 2)))

const colors = ['#9cc3f2', '#257de0', '#123f73']
const layers = stackLayers([hoursFrom(3, 11), hoursFrom(2.2, 12), hoursFrom(1.2, 12.5)])

export default function Example() {
  return (
    <Chart
      label="Where the wind comes from"
      x={directions}
      projection={{ innerRadius: 0.1, startDegrees: -11.25 }}
      interactive={false}
    >
      <Grid lines="y" />
      {layers.map((layer, i) => (
        <Bars key={colors[i]} {...layer} fill={colors[i]} barWidth={0.92} gap={1} />
      ))}
      <PolarAxis xTicks={16} yTicks={3} />
    </Chart>
  )
}
