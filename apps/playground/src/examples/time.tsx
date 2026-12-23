import { createTimeScale, pickColumns } from '@plotkit/core'
import { Area, Axes, Band, Chart, Line } from '@plotkit/react'

// Rows, as an API or a database answers them
const rows = Array.from({ length: 14 * 24 }, (_value, hour) => ({
  measuredAt: new Date(Date.UTC(2026, 2, 1, hour)),
  load: 42 + 22 * Math.sin((hour - 8) / 3.82) + 7 * Math.sin(hour / 27),
}))
const load = pickColumns(rows, { x: 'measuredAt', y: 'load' })
const outage = [Date.UTC(2026, 2, 6, 4), Date.UTC(2026, 2, 7, 1)] as const

const x = { scale: createTimeScale('utc'), domain: [load.x[0]!, load.x.at(-1)!] as const }

export default function Example() {
  return (
    <Chart label="Two weeks of load" x={x} y={[0, 100]}>
      <Axes y={{ format: value => `${value}%` }} grid="y" />
      <Band x={outage} fill="#f47230" opacity={0.18} />
      <Area data={load} fill="#257de0" opacity={0.3} baseOpacity={0} />
      <Line data={load} stroke="#257de0" width={1.5} />
    </Chart>
  )
}
