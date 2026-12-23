import { GridData, viridis } from '@plotkit/core'
import {
  Axes3D,
  Chart3D,
  Crosshair3D,
  Surface,
  Tooltip,
  useCursorValue,
} from '@plotkit/react'

const SIZE = 200
const values = Float32Array.from({ length: SIZE * SIZE }, (_value, i) => {
  const x = ((i % SIZE) / SIZE - 0.5) * 16
  const y = (Math.floor(i / SIZE) / SIZE - 0.5) * 16
  const distance = Math.hypot(x, y)

  return distance === 0 ? 1 : Math.sin(distance) / distance
})
const heights = new GridData({ columns: SIZE, rows: SIZE, values })

const Readout = () => {
  const value = useCursorValue()

  return (
    <>
      <strong>{value?.z.toFixed(2)}</strong>
      <span>
        at {value?.x.toFixed(1)}, {value?.y.toFixed(1)}
      </span>
    </>
  )
}

export default function Example() {
  return (
    <Chart3D label="A surface">
      <Axes3D x="x" y="y" z="Height" />
      <Surface
        data={heights}
        xRange={[-8, 8]}
        yRange={[-8, 8]}
        ramp={viridis}
        lines="cells"
      />
      <Crosshair3D />
      <Tooltip className="tooltip">
        <Readout />
      </Tooltip>
    </Chart3D>
  )
}
