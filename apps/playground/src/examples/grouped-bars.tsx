import { Axes, Bars, Chart } from '@plotkit/react'

const teams = ['Design', 'Data', 'Web', 'Mobile', 'Infra']
const lastYear = [12, 19, 24, 15, 9]
const thisYear = [16, 22, 21, 23, 14]

export default function Example() {
  return (
    <Chart label="People by team" x={teams} interactive={false}>
      <Axes grid="y" />
      <Bars
        data={lastYear}
        barWidth={0.36}
        offset={-0.2}
        cornerRadius={5}
        fill="#9cc3f2"
      />
      <Bars
        data={thisYear}
        barWidth={0.36}
        offset={0.2}
        cornerRadius={5}
        fill="#257de0"
      />
    </Chart>
  )
}
