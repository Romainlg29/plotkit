import { SampleSeries } from '@plotkit/core'
import {
  Area,
  Axes,
  Chart,
  Crosshair,
  DefaultInteractions,
  Line,
  Tooltip,
  useAxisView,
  useCursor,
  useNearestSample,
} from '@plotkit/react'

const COUNT = 200_000
const createSeries = (seed: number) =>
  new SampleSeries({
    y: Float32Array.from(
      { length: COUNT },
      (_value, i) =>
        Math.sin(i / 4000 + seed) * 0.8 +
        Math.sin(i / 700) * 0.3 +
        (Math.random() - 0.5) * 0.4,
    ),
    step: 0.01,
  })

const charts = [
  { name: 'Load', unit: 'kW', color: '#257de0', series: createSeries(1) },
  { name: 'Temperature', unit: '°C', color: '#f47230', series: createSeries(4) },
]

const Readout = ({ series, unit }: { series: SampleSeries; unit: string }) => {
  const sample = useNearestSample(series)

  return (
    <>
      <strong>
        {sample?.y.toFixed(2)} {unit}
      </strong>
      <span>{sample?.x.toFixed(1)} s</span>
    </>
  )
}

export default function Example() {
  // Shared by both charts: they pan, zoom and point together
  const x = useAxisView({ maximumZoom: 2000 })
  const cursor = useCursor()

  return (
    <div className="stack">
      {charts.map(({ name, unit, color, series }) => (
        <Chart
          key={name}
          label={name}
          x={x}
          y={[-2, 2]}
          cursor={cursor}
          style={{ height: '50%' }}
        >
          <Axes y={`${name} (${unit})`} />
          <Area data={series} base={-2} fill={color} opacity={0.12} />
          <Line data={series} stroke={color} />
          <Crosshair lines="x" />
          <Tooltip className="tooltip">
            <Readout series={series} unit={unit} />
          </Tooltip>
          <DefaultInteractions axes="x" />
        </Chart>
      ))}
    </div>
  )
}
