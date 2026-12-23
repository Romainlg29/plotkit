import { SampleSeries } from '@plotkit/core'
import { Area, Axis, Crosshair, Grid, Line, Plot, PlotCanvas, Tooltip, useAxisView, useCursor, useCursorValue } from '@plotkit/react'

import { createSignal } from '../scenes/data.ts'

const load = new SampleSeries({ y: createSignal(200_000, 11), start: 0, step: 0.01 })
const temperature = new SampleSeries({ y: createSignal(200_000, 12), start: 0, step: 0.01 })
const HEIGHT = { height: 140 }

const Readout = ({ series, unit }: { series: SampleSeries; unit: string }) => {
  const value = useCursorValue()

  const index = value === null ? null : series.findNearest(value.x)

  if (index === null) return null

  return (
    <>
      <strong>
        {series.getY(index).toFixed(2)} {unit}
      </strong>
      <span>{series.getX(index).toFixed(1)} s</span>
    </>
  )
}

/** Two canvases, one view and one cursor: they pan, zoom and point together. */
export const LinkedCharts = () => {
  const x = useAxisView({ domain: [0, 2000], maximumZoom: 2000 })
  const cursor = useCursor()

  return [
    { name: 'Load', series: load, unit: 'kW', color: 'var(--series-1)' },
    { name: 'Temperature', series: temperature, unit: '°C', color: 'var(--series-2)' },
  ].map(({ name, series, unit, color }) => (
    <PlotCanvas key={name} label={name} style={HEIGHT}>
      <Plot x={x} y={[-1.5, 2.5]} cursor={cursor} gestures={{ pan: 'x', zoom: 'x' }}>
        <Grid />
        <Area data={series} base={-1.5} fill={color} opacity={0.12} />
        <Line data={series} stroke={color} />
        <Axis edge="bottom" />
        <Axis edge="left" title={`${name} (${unit})`} />
        <Crosshair lines="x" />
        <Tooltip className="tooltip">
          <Readout series={series} unit={unit} />
        </Tooltip>
      </Plot>
    </PlotCanvas>
  ))
}
