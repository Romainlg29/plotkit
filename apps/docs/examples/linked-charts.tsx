import { SampleSeries } from '@plotkit/core'
import { Area, Axis, Crosshair, Grid, Line, Plot, PlotCanvas, Tooltip, useAxisView, useCursor, useCursorValue } from '@plotkit/react'

const HOURS = 24
const SAMPLES = 86_400
const createDay = (peakHour: number, base: number, height: number) =>
  new SampleSeries({
    y: Float32Array.from({ length: SAMPLES }, (_empty, second) => {
      const hour = second / 3600

      return base + height * Math.exp(-((hour - peakHour) ** 2) / 14) + Math.sin(hour * 9) * height * 0.06 + (Math.random() - 0.5) * height * 0.1
    }),
    step: 1 / 3600,
  })

const CHARTS = [
  { name: 'Power', unit: 'kW', series: createDay(18, 12, 60), color: 'var(--series-1)' },
  { name: 'Temperature', unit: '°C', series: createDay(15, 9, 14), color: 'var(--series-2)' },
]
const HALF = { height: '50%' }

/** Renders on every move of the pointer, so it is a component of its own. */
const Readout = ({ series, unit }: { series: SampleSeries; unit: string }) => {
  const cursor = useCursorValue()
  const index = cursor === null ? null : series.findNearest(cursor.x)

  return index === null ? null : `${series.getY(index).toFixed(1)} ${unit}`
}

/** Two canvases given one view and one cursor: they pan, zoom and point together. */
export default function LinkedCharts() {
  const hours = useAxisView({ domain: [0, HOURS] })
  const cursor = useCursor()

  return CHARTS.map(({ name, unit, series, color }) => (
    <PlotCanvas key={name} label={name} style={HALF}>
      <Plot x={hours} y={[0, name === 'Power' ? 90 : 30]} cursor={cursor} gestures={{ pan: 'x', zoom: 'x', wheel: 'with-control' }}>
        <Grid />
        <Area data={series} fill={color} opacity={0.25} baseOpacity={0} />
        <Line data={series} stroke={color} />
        <Axis edge="bottom" />
        <Axis edge="left" title={`${name} (${unit})`} />
        <Crosshair lines="x" />
        <Tooltip className="example-tooltip">
          <Readout series={series} unit={unit} />
        </Tooltip>
      </Plot>
    </PlotCanvas>
  ))
}
