import { sampleVectorField3D, viridis } from '@plotkit/core'
import { Axes3D, Chart3D, Tooltip, useHit, Vectors3D } from '@plotkit/react'

/** The magnetic field of a small magnet that stands in the middle. */
const readField = (x: number, y: number, z: number) => {
  const distance = Math.max(0.5, Math.hypot(x, y, z))
  const along = (3 * z) / distance ** 5

  return [along * x, along * y, along * z - 1 / distance ** 3] as const
}

const field = sampleVectorField3D(readField, {
  xRange: [-2, 2],
  yRange: [-2, 2],
  zRange: [-2, 2],
  columns: 7,
  rows: 7,
  layers: 7,
})

const Strength = () => {
  const hit = useHit()

  if (hit === null) return null

  const { alongX, alongY, alongZ } = field
  const { index } = hit

  return (
    <>{Math.hypot(alongX[index]!, alongY[index]!, alongZ[index]!).toFixed(2)} tesla</>
  )
}

export default function Example() {
  return (
    <Chart3D label="The field of a magnet" proportions={[1, 1, 1]}>
      <Axes3D />
      <Vectors3D
        data={field}
        ramp={viridis}
        valueRange={[0, 0.8]}
        lengths="equal"
        pivot="middle"
      />
      <Tooltip className="tooltip">
        <Strength />
      </Tooltip>
    </Chart3D>
  )
}
