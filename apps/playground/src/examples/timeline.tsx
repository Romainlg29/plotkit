import { createTimeScale } from '@plotkit/core'
import { Axes, Bars, Chart, Rule } from '@plotkit/react'

const day = (date: number): number => Date.UTC(2026, 4, date)

const tasks = [
  { name: 'Launch', from: day(26), to: day(29), color: '#f47230' },
  { name: 'Testing', from: day(18), to: day(27), color: '#00b894' },
  { name: 'Build', from: day(8), to: day(22), color: '#257de0' },
  { name: 'Design', from: day(4), to: day(13), color: '#8b5cf6' },
  { name: 'Research', from: day(1), to: day(6), color: '#9ca3af' },
]

const x = { scale: createTimeScale('utc'), domain: [day(1), day(31)] as const }

export default function Example() {
  return (
    <Chart label="A project plan" x={x} y={tasks.map(({ name }) => name)}>
      <Axes grid="x" />
      <Bars
        data={tasks.map(({ to }) => to)}
        base={tasks.map(({ from }) => from)}
        fills={tasks.map(({ color }) => color)}
        direction="across"
        barWidth={0.55}
        cornerRadius={6}
        roundedCorners="all"
      />
      <Rule x={day(20)} stroke="#dc2626" dash={[5, 4]} />
    </Chart>
  )
}
