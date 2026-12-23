import { Axes, Chart, Waterfall } from '@plotkit/react'

const steps = ['Start', 'Sales', 'Services', 'Salaries', 'Rent', 'Tax', 'End']
// The first and the last are totals: what the last one is, the chart works out
const changes = [120, 85, 40, -92, -24, -18, 0]

export default function Example() {
  return (
    <Chart label="From January to December" x={steps} interactive={false}>
      <Axes y={{ format: value => `${value} k€` }} grid="y" />
      <Waterfall data={changes} totals={[0, 6]} format={value => `${value}`} />
    </Chart>
  )
}
