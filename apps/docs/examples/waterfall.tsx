import { GridData, inferno } from '@plotkit/core'
import { Axis, Heatmap, Plot, PlotCanvas, useInstance } from '@plotkit/react'
import { useEffect } from 'react'

const BANDS = 512
const SWEEPS = 240
const FREQUENCIES = [0, 24] as const

/** A made-up spectrum: two tones that wander over some noise. */
const measure = (sweep: number, band: number) => {
  const first = BANDS * (0.55 + 0.3 * Math.sin(sweep / 31))
  const second = BANDS * (0.25 + 0.12 * Math.cos(sweep / 13))

  return Math.exp(-((band - first) ** 2) / 90) + 0.7 * Math.exp(-((band - second) ** 2) / 300) + Math.random() * 0.15
}

/** Thirty rows a second. Each one goes to the GPU alone: the rest of the picture is already there. */
export default function Waterfall() {
  const sweeps = useInstance(() => new GridData({ columns: BANDS, rows: SWEEPS }), [])

  useEffect(() => {
    let sweep = 0
    const timer = setInterval(() => {
      sweeps.appendRow(Float32Array.from({ length: BANDS }, (_empty, band) => measure(sweep, band)))
      sweep++
    }, 1000 / 30)

    return () => clearInterval(timer)
  }, [sweeps])

  return (
    <PlotCanvas label="A scrolling spectrum">
      <Plot x={FREQUENCIES} y={[0, SWEEPS]} gestures="none">
        <Heatmap data={sweeps} xRange={FREQUENCIES} yRange={[0, SWEEPS]} valueRange={[0, 1.2]} ramp={inferno} />
        <Axis edge="bottom" title="Frequency (kHz)" />
        <Axis edge="left" title="Sweep" />
      </Plot>
    </PlotCanvas>
  )
}
