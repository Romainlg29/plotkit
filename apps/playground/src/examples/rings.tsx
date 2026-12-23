import { Chart, Gauge, Tooltip, useHit } from '@plotkit/react'

const goals = [
  { name: 'Move', done: 82, color: '#e0457b' },
  { name: 'Exercise', done: 64, color: '#00a884' },
  { name: 'Stand', done: 91, color: '#1799b5' },
]

const Readout = () => {
  const goal = goals[useHit()?.index ?? -1]

  return goal === undefined ? null : (
    <>
      <strong>{goal.name}</strong>
      <span>{goal.done}%</span>
    </>
  )
}

export default function Example() {
  return (
    <Chart
      label="Goals of the day"
      projection={{ innerRadius: 0.4 }}
      margin={12}
      interactive={false}
    >
      <Gauge
        data={goals.map(({ done }) => done)}
        fills={goals.map(({ color }) => color)}
        text="3 goals"
        textStyle={{ size: 16 }}
      />
      <Tooltip className="tooltip">
        <Readout />
      </Tooltip>
    </Chart>
  )
}
