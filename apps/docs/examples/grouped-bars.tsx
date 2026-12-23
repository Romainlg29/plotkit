import { logarithmicScale } from '@plotkit/core'
import { Axis, Bars, Grid, Plot, PlotCanvas } from '@plotkit/react'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const VISITS = [420, 510, 380, 2900, 6100, 900, 640]
const ORDERS = [18, 25, 14, 160, 410, 52, 31]
// Each bar stands at its place in the array, half a step from the edges
const DOMAIN = [-0.5, DAYS.length - 0.5] as const

/** Two bars a day on a logarithmic scale. */
export default function GroupedBars() {
  return (
    <PlotCanvas label="Visits and orders by day">
      <Plot x={DOMAIN} y={{ domain: [1, 10_000], scale: logarithmicScale }} gestures="none">
        <Grid lines="y" />
        <Bars data={VISITS} barWidth={0.34} offset={-0.19} fill="var(--series-1)" cornerRadius={4} />
        <Bars data={ORDERS} barWidth={0.34} offset={0.19} fill="var(--series-2)" cornerRadius={4} />
        <Axis edge="bottom" ticks={DAYS.length} format={value => DAYS[value] ?? ''} />
        <Axis edge="left" />
      </Plot>
    </PlotCanvas>
  )
}
