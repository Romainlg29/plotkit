import { GridData, inferno } from '@plotkit/core'
import { Axes, Chart, Heatmap, useAnimationFrame, useInstance } from '@plotkit/react'

const BANDS = 512
const SWEEPS = 240
const FREQUENCIES = [0, 24] as const

/** A made-up spectrum: two tones that wander over some noise. */
const measure = (sweep: number, band: number) => {
  const first = BANDS * (0.55 + 0.3 * Math.sin(sweep / 31))
  const second = BANDS * (0.25 + 0.12 * Math.cos(sweep / 13))

  return Math.exp(-((band - first) ** 2) / 90) + 0.7 * Math.exp(-((band - second) ** 2) / 300) + Math.random() * 0.15
}

/** Returns what adds the next row. */
const createSweeper = (sweeps: GridData) => {
  const row = new Float32Array(BANDS)
  let sweep = 0

  return (): void => {
    for (let band = 0; band < BANDS; band++) row[band] = measure(sweep, band)

    sweeps.appendRow(row)
    sweep++
  }
}

/** Thirty rows a second. Each one goes to the GPU alone: the rest of the picture is already there. */
const Sweeps = () => {
  const sweeps = useInstance(() => new GridData({ columns: BANDS, rows: SWEEPS }), [])
  const addSweep = useInstance(() => createSweeper(sweeps), [sweeps])

  useAnimationFrame(addSweep, { framesPerSecond: 30 })

  return <Heatmap data={sweeps} xRange={FREQUENCIES} valueRange={[0, 1.2]} ramp={inferno} />
}

export default function Waterfall() {
  return (
    <Chart label="A scrolling spectrum" interactive={false}>
      <Sweeps />
      <Axes x="Frequency (kHz)" y="Sweep" grid="none" />
    </Chart>
  )
}
