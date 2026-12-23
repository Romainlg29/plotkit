import { Axes, Chart, Scatter, Segments } from '@plotkit/react'

const countries = [
  { name: 'Spain', before: 21, after: 52 },
  { name: 'Germany', before: 17, after: 53 },
  { name: 'France', before: 14, after: 27 },
  { name: 'Italy', before: 22, after: 38 },
  { name: 'Poland', before: 7, after: 26 },
]
const rows = countries.map((_country, i) => i)
const before = countries.map(country => country.before)
const after = countries.map(country => country.after)

export default function Example() {
  return (
    <Chart
      label="Made-up shares, before and after"
      x={[0, 60]}
      y={countries.map(({ name }) => name)}
      interactive={false}
    >
      <Axes x={{ format: value => `${value}%` }} grid="x" />
      <Segments data={{ x: before, y: rows, toX: after }} stroke="#94a3b8" width={4} />
      <Scatter data={{ x: before, y: rows }} radius={7} fill="#94a3b8" />
      <Scatter data={{ x: after, y: rows }} radius={7} fill="#257de0" />
    </Chart>
  )
}
