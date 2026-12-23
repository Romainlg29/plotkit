import { logarithmicScale } from '@plotkit/core'
import { Axes, Bars, Chart } from '@plotkit/react'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const VISITS = [420, 510, 380, 2900, 6100, 900, 640]
const ORDERS = [18, 25, 14, 160, 410, 52, 31]

/** Two bars a day on a logarithmic scale. */
export default function GroupedBars() {
  return (
    <Chart label="Visits and orders by day" x={DAYS} y={{ domain: [1, 10_000], scale: logarithmicScale }} interactive={false}>
      <Axes grid="y" />
      <Bars data={VISITS} barWidth={0.34} offset={-0.19} fill="var(--series-1)" cornerRadius={4} />
      <Bars data={ORDERS} barWidth={0.34} offset={0.19} fill="var(--series-2)" cornerRadius={4} />
    </Chart>
  )
}
