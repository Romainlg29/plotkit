import { Axis, Crosshair, Grid, Line, Plot, PlotCanvas } from '@plotkit/react'

const SAMPLES = 1_000_000
// Any array of numbers does: this one is made up
const VALUES = Float32Array.from(
  { length: SAMPLES },
  (_empty, i) => 50 + 22 * Math.sin(i / 60_000) + 10 * Math.sin(i / 17_000) + (Math.random() - 0.5) * (6 + 5 * Math.sin(i / 90_000)),
)

/** A line of a million samples: drag to pan, hold Ctrl and turn the wheel to zoom, double-click to reset. */
export default function FirstChart() {
  return (
    <PlotCanvas label="A signal of a million samples">
      <Plot x={[0, SAMPLES - 1]} y={[0, 100]} gestures={{ pan: 'x', zoom: 'x', wheel: 'with-control' }}>
        <Grid />
        <Line data={VALUES} stroke="var(--series-1)" />
        <Axis edge="bottom" title="Sample" />
        <Axis edge="left" />
        <Crosshair lines="x" />
      </Plot>
    </PlotCanvas>
  )
}
