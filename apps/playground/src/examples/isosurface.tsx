import { createVolumeData, viridis } from '@plotkit/core'
import { Axes3D, Chart3D, Isosurfaces, Tooltip, useCursorValue } from '@plotkit/react'
import { useMemo, useState } from 'react'

const area = { xRange: [-3, 3], yRange: [-3, 3], zRange: [-3, 3] } as const

/** The strength of four charges, two of them in the other direction. */
const charges = [
  [-1.2, -0.6, -0.8, 1],
  [1.2, 0.7, 0.8, 1],
  [-0.8, 1.1, 1, -0.8],
  [0.9, -1.2, -1, -0.8],
] as const

const field = createVolumeData(
  (x, y, z) =>
    charges.reduce(
      (total, [left, front, bottom, strength]) =>
        total + strength / (0.3 + Math.hypot(x - left, y - front, z - bottom)),
      0,
    ),
  { ...area, columns: 72, rows: 72, layers: 72 },
)

const Place = () => {
  const value = useCursorValue()

  return (
    <>
      {value?.x.toFixed(1)}, {value?.y.toFixed(1)}, {value?.z.toFixed(1)}
    </>
  )
}

export default function Example() {
  const [strength, setStrength] = useState(0.5)
  const levels = useMemo(() => [-strength, strength], [strength])

  return (
    <div className="stack">
      <label>
        Where the field is {strength.toFixed(2)} strong{' '}
        <input
          type="range"
          min={0.05}
          max={1.6}
          step={0.01}
          value={strength}
          onChange={event => setStrength(event.target.valueAsNumber)}
        />
      </label>
      <Chart3D
        label="Surfaces of equal strength around four charges"
        proportions={[1, 1, 1]}
        style={{ flex: 1, minHeight: 0 }}
      >
        <Axes3D x="x" y="y" z="z" />
        <Isosurfaces
          data={field}
          {...area}
          levels={levels}
          ramp={viridis}
          valueRange={[-1, 1]}
        />
        <Tooltip className="tooltip">
          <Place />
        </Tooltip>
      </Chart3D>
    </div>
  )
}
