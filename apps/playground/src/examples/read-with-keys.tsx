import { createTimeScale } from '@plotkit/core'
import {
  Axes,
  Chart,
  Crosshair,
  DefaultInteractions,
  KeyRead,
  Line,
  Tooltip,
  useCursorValue,
} from '@plotkit/react'

const days = Array.from({ length: 60 }, (_value, i) => Date.UTC(2026, 2, 1 + i))
const createVisits = (seed: number) =>
  days.map((_day, i) =>
    Math.round(400 + 160 * Math.sin(i / 6 + seed) + 60 * Math.sin(i * 2.1 + seed)),
  )

const time = { scale: createTimeScale('utc') }
const sites = [
  { name: 'Shop', color: '#257de0', data: { x: days, y: createVisits(0) } },
  { name: 'Blog', color: '#f47230', data: { x: days, y: createVisits(3) } },
]

const Readout = () => {
  const value = useCursorValue()

  return value === null ? null : <strong>{Math.round(value.y)} visits</strong>
}

export default function Example() {
  return (
    <div className="stack">
      <p>
        Click the chart or press Tab, then use the arrow keys. A screen reader says each
        value; Escape stops.
      </p>
      <Chart label="Visits per day" x={time} style={{ flex: 1 }}>
        <Axes y="Visits" />
        {sites.map(({ name, color, data }) => (
          <Line key={name} name={name} data={data} stroke={color} width={2} />
        ))}
        <Crosshair />
        <Tooltip className="tooltip">
          <Readout />
        </Tooltip>
        <DefaultInteractions axes="x" />
        <KeyRead />
      </Chart>
    </div>
  )
}
