import { GridData, inferno } from '@plotkit/core'
import { Axis, Heatmap, Plot, PlotCanvas } from '@plotkit/react'
import { useEffect, useState } from 'react'

const COLUMNS = 512
const ROWS = 200

const createGrid = () => new GridData({ columns: COLUMNS, rows: ROWS })

/** A row at a time, scrolling up: each frame sends the GPU that row and nothing else. */
export const Spectrogram = () => {
  const [grid] = useState(createGrid)

  useEffect(() => {
    const row = new Float32Array(COLUMNS)
    let step = 0
    const timer = setInterval(() => {
      for (let column = 0; column < COLUMNS; column++) {
        const center = COLUMNS * (0.5 + 0.35 * Math.sin(step / 25))
        const second = COLUMNS * (0.3 + 0.1 * Math.cos(step / 9))

        row[column] =
          Math.exp(-((column - center) ** 2) / 120) + 0.6 * Math.exp(-((column - second) ** 2) / 400) + Math.abs(Math.sin(column * 12.9 + step * 78.2)) * 0.12
      }

      grid.appendRow(row)
      step++
    }, 33)

    return () => clearInterval(timer)
  }, [grid])

  return (
    <PlotCanvas label="A scrolling spectrogram">
      <Plot x={[0, 24]} y={[0, ROWS]}>
        <Heatmap data={grid} xRange={[0, 24]} yRange={[0, ROWS]} valueRange={[0, 1.1]} ramp={inferno} />
        <Axis edge="bottom" title="Frequency (kHz)" />
        <Axis edge="left" title="Sweep" />
      </Plot>
    </PlotCanvas>
  )
}
