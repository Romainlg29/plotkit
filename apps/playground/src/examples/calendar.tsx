import { createColorScale, createCategoryScale } from '@plotkit/core'
import { Axis, Chart, Labels, Scatter, Tooltip, useHit } from '@plotkit/react'

const DAY = 86_400_000
const start = Date.UTC(2026, 0, 1)
const weekday = (date: number) => (new Date(date).getUTCDay() + 6) % 7
const firstMonday = start - weekday(start) * DAY

const days = Array.from({ length: 365 }, (_value, i) => {
  const date = start + i * DAY
  const isWeekend = weekday(date) > 4
  const commits = Math.floor(Math.random() ** 2 * (isWeekend ? 5 : 16))

  return {
    commits,
    name: new Date(date).toLocaleDateString('en', {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }),
    // A column for each week, a row for each weekday
    at: [Math.floor((date - firstMonday) / (7 * DAY)), 6 - weekday(date)] as const,
  }
})
const readColor = createColorScale({
  domain: [1, 14],
  ramp: ['#bfe3d5', '#00a884', '#00513f'],
})
const colors = days.map(({ commits }) => readColor(commits === 0 ? undefined : commits))

const y = {
  scale: createCategoryScale(['Sun', 'Sat', 'Fri', 'Thu', 'Wed', 'Tue', 'Mon']),
  domain: [-0.5, 7.5] as const,
}
const months = Array.from({ length: 12 }, (_value, month) => {
  const date = Date.UTC(2026, month, 4)

  return {
    text: new Date(date).toLocaleDateString('en', { month: 'short', timeZone: 'UTC' }),
    x: Math.floor((date - firstMonday) / (7 * DAY)) - 0.5,
    y: 7,
  }
})

const Readout = () => {
  const day = days[useHit()?.index ?? -1]

  return day === undefined ? null : (
    <>
      <strong>{day.name}</strong>
      <span>{day.commits} commits</span>
    </>
  )
}

export default function Example() {
  return (
    <Chart
      label="A year of commits"
      x={[-0.8, 52.8]}
      y={y}
      aspect={1}
      interactive={false}
    >
      <Axis edge="left" />
      <Labels labels={months} align="left" size={11} />
      <Scatter
        data={days.map(({ at }) => at)}
        fills={colors}
        symbol="square"
        radius={4}
      />
      <Tooltip className="tooltip">
        <Readout />
      </Tooltip>
    </Chart>
  )
}
