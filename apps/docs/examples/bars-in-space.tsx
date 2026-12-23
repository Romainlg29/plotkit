import { GridData } from '@plotkit/core'
import { Axes3D, Bars3D, Chart3D, DefaultInteractions, KeyOrbit } from '@plotkit/react'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const SHIFTS = ['Morning', 'Noon', 'Evening']
const orders = new GridData({ columns: 5, rows: 3, values: [32, 41, 38, 45, 52, 58, 64, 61, 70, 83, 40, 38, 46, 59, 91] })

export default function Orders() {
  return (
    <Chart3D label="Orders by day and shift" x={DAYS} y={SHIFTS}>
      <Axes3D z="Orders" />
      <Bars3D data={orders} ramp={['#9cc9f5', '#257de0', '#123f7a']} />
      <DefaultInteractions />
      <KeyOrbit left="a" right="d" up="w" down="s" />
    </Chart3D>
  )
}
