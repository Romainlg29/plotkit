import { GridData, viridis } from '@plotkit/core'
import { Axes3D, Chart3D, Crosshair3D, Surface, Tooltip, useCursorValue } from '@plotkit/react'

const SIZE = 160
const RANGE = [-3, 3] as const

const measure = (x: number, y: number) =>
  3 * (1 - x) ** 2 * Math.exp(-(x ** 2) - (y + 1) ** 2) - 10 * (x / 5 - x ** 3 - y ** 5) * Math.exp(-(x ** 2) - y ** 2) - Math.exp(-((x + 1) ** 2) - y ** 2) / 3

const place = (index: number) => RANGE[0] + (index / (SIZE - 1)) * (RANGE[1] - RANGE[0])
const heights = new GridData({
  columns: SIZE,
  rows: SIZE,
  values: Float32Array.from({ length: SIZE * SIZE }, (_empty, i) => measure(place(i % SIZE), place(Math.floor(i / SIZE)))),
})

const Height = () => <strong>{useCursorValue()?.z.toFixed(2)}</strong>

export default function Peaks() {
  return (
    <Chart3D label="Three hills and three hollows" z={[-16, 9]}>
      <Axes3D x="x" y="y" z="Height" />
      <Surface data={heights} xRange={RANGE} yRange={RANGE} ramp={viridis} lines="cells" />
      <Surface data={heights} xRange={RANGE} yRange={RANGE} ramp={viridis} lines="heights" flatAt={-16} />
      <Crosshair3D />
      <Tooltip className="tooltip">
        <Height />
      </Tooltip>
    </Chart3D>
  )
}
