import { GridData, sampleVectorField, viridis } from '@plotkit/core'
import { Axes, Chart, Contours, Vectors } from '@plotkit/react'

const area = { xRange: [-3, 3], yRange: [-2, 2] } as const
const COLUMNS = 120
const ROWS = 80

/** Two hills beside each other. */
const readHeight = (x: number, y: number) =>
  Math.exp(-((x + 1.2) ** 2) - y ** 2) +
  0.7 * Math.exp(-((x - 1.3) ** 2) - (y - 0.4) ** 2)

/** The way down from a place: how much lower it gets along x and along y. */
const readDescent = (x: number, y: number) => {
  const step = 0.01

  return [
    (readHeight(x - step, y) - readHeight(x + step, y)) / (2 * step),
    (readHeight(x, y - step) - readHeight(x, y + step)) / (2 * step),
  ] as const
}

const heights = new GridData({
  columns: COLUMNS,
  rows: ROWS,
  values: Float32Array.from({ length: COLUMNS * ROWS }, (_value, i) =>
    readHeight(
      ((i % COLUMNS) / (COLUMNS - 1)) * 6 - 3,
      (Math.floor(i / COLUMNS) / (ROWS - 1)) * 4 - 2,
    ),
  ),
})
const descent = sampleVectorField(readDescent, { ...area, columns: 27, rows: 18 })

export default function Example() {
  return (
    <Chart label="The way down from two hills" x={[-3, 3]} y={[-2, 2]} aspect={1}>
      <Axes grid="none" />
      <Contours data={heights} {...area} levels={8} stroke="#c3c8d0" />
      <Vectors data={descent} ramp={viridis} pivot="middle" />
    </Chart>
  )
}
