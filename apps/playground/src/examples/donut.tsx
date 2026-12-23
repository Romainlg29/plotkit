import { createSlices } from '@plotkit/core'
import { Chart, Labels, Pie } from '@plotkit/react'

const parts = [
  { name: 'Rent', value: 38, color: '#257de0' },
  { name: 'Food', value: 22, color: '#00b894' },
  { name: 'Travel', value: 16, color: '#f4a930' },
  { name: 'Savings', value: 14, color: '#8b5cf6' },
  { name: 'Other', value: 10, color: '#f47230' },
]
const values = parts.map(({ value }) => value)
const labels = createSlices(values).map(({ middle }, i) => ({
  text: parts[i]!.name,
  x: middle,
  y: 0.5,
}))

export default function Example() {
  return (
    // For a full pie, take innerRadius off; for half of one, add startDegrees: -90 and sweepDegrees: 180
    <Chart
      label="A monthly budget"
      projection={{ innerRadius: 0.5 }}
      margin={16}
      interactive={false}
    >
      <Pie
        data={values}
        fills={parts.map(({ color }) => color)}
        gap={4}
        cornerRadius={8}
      />
      <Labels labels={labels} color="white" weight={600} size={13} />
    </Chart>
  )
}
