import { Axes, Chart, Legend, Line } from '@plotkit/react'

const createLoad = (phase: number, height: number): number[] =>
  Array.from({ length: 97 }, (_value, i) => height * (1.2 + Math.sin(i / 11 + phase)))

const STATIONS = [
  { name: 'North', stroke: '#257de0', data: createLoad(0, 40) },
  { name: 'South', stroke: '#f47230', data: createLoad(1.4, 26) },
  { name: 'East', stroke: '#00b894', data: createLoad(2.6, 14) },
  { name: 'West', stroke: '#a855f7', data: createLoad(4, 7) },
]

/** Point at a name to pick it out, click it to hide its line. */
export default function Example() {
  return (
    <Chart label="Load of four stations">
      <Axes x="Quarter of an hour" y="Load (kW)" />
      {STATIONS.map(station => (
        <Line key={station.name} width={2} {...station} />
      ))}
      <Legend />
    </Chart>
  )
}
