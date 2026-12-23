import { Axes, Bars, Chart } from '@plotkit/react'

const steps = ['Start', 'Sales', 'Services', 'Salaries', 'Rent', 'Tax', 'End']
const changes = [120, 85, 40, -92, -24, -18]

// Each bar starts where the one before ended; the last stands on zero
let total = 0
const base = changes.map(change => (total += change) - change)
const ends = changes.map((change, i) => base[i]! + change)

const colorOf = (change: number, i: number) =>
  i === 0 ? '#257de0' : change > 0 ? '#00b894' : '#f47230'

export default function Example() {
  return (
    <Chart label="From January to December" x={steps} interactive={false}>
      <Axes y={{ format: value => `${value} k€` }} grid="y" />
      <Bars
        data={[...ends, total]}
        base={[...base, 0]}
        fills={[...changes.map((change, i) => colorOf(change, i)), '#257de0']}
        cornerRadius={4}
        roundedCorners="all"
      />
    </Chart>
  )
}
