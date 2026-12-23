import { Axes, Chart, Crosshair, DefaultInteractions, Line } from '@plotkit/react'

const SAMPLES = 1_000_000
// Any array of numbers does: this one is made up
const VALUES = Float32Array.from(
  { length: SAMPLES },
  (_empty, i) => 50 + 22 * Math.sin(i / 60_000) + 10 * Math.sin(i / 17_000) + (Math.random() - 0.5) * (6 + 5 * Math.sin(i / 90_000)),
)

/** A line of a million samples: drag to pan, hold Ctrl or Command and turn the wheel to zoom, double-click to reset. */
export default function FirstChart() {
  return (
    <Chart label="A signal of a million samples" y={[0, 100]}>
      <Axes x="Sample" />
      <Line data={VALUES} stroke="var(--series-1)" />
      <Crosshair lines="x" />
      <DefaultInteractions axes="x" wheelKeys="Mod" />
    </Chart>
  )
}
