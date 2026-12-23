import { GridData } from '@plotkit/core'
import { Axes, Chart, Contours, Heatmap } from '@plotkit/react'

const COLUMNS = 160
const ROWS = 90

const values = Float32Array.from({ length: COLUMNS * ROWS }, (_value, i) => {
  const x = (i % COLUMNS) / 24
  const y = Math.floor(i / COLUMNS) / 24

  return (
    Math.sin(x * 1.7) * Math.cos(y * 2.1) +
    0.6 * Math.exp(-((x - 4) ** 2) - (y - 2) ** 2) +
    0.3 * Math.sin(x + y * 2)
  )
})
const heights = new GridData({ columns: COLUMNS, rows: ROWS, values })
const x = [0, 32] as const
const y = [0, 18] as const

export default function Example() {
  return (
    <Chart label="A map of heights" aspect={1}>
      <Heatmap data={heights} xRange={x} yRange={y} interpolation="linear" />
      <Contours
        data={heights}
        xRange={x}
        yRange={y}
        levels={10}
        stroke="white"
        width={1}
        opacity={0.7}
      />
      <Axes x="East (km)" y="North (km)" grid="none" />
    </Chart>
  )
}
