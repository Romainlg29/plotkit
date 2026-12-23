import { GridData, inferno } from '@plotkit/core'
import { Axes, Chart, Heatmap, useInstance } from '@plotkit/react'
import { useEffect } from 'react'

const COLUMNS = 512
const ROWS = 200

const readLevel = (column: number, step: number): number => {
  const loud = COLUMNS * (0.5 + 0.35 * Math.sin(step / 25))
  const quiet = COLUMNS * (0.3 + 0.1 * Math.cos(step / 9))

  return (
    Math.exp(-((column - loud) ** 2) / 120) +
    0.6 * Math.exp(-((column - quiet) ** 2) / 400) +
    Math.random() * 0.12
  )
}

export default function Example() {
  const grid = useInstance(() => new GridData({ columns: COLUMNS, rows: ROWS }), [])

  useEffect(() => {
    const row = new Float32Array(COLUMNS)
    let step = 0
    const timer = setInterval(() => {
      for (let column = 0; column < COLUMNS; column++) {
        row[column] = readLevel(column, step)
      }

      // The others scroll up: only this row goes to the GPU
      grid.appendRow(row)
      step++
    }, 33)

    return () => clearInterval(timer)
  }, [grid])

  return (
    <Chart label="A scrolling spectrogram">
      <Heatmap data={grid} xRange={[0, 24]} valueRange={[0, 1.1]} ramp={inferno} />
      <Axes x="Frequency (kHz)" y="Sweep" grid="none" />
    </Chart>
  )
}
