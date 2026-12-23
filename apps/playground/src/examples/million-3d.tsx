import { inferno } from '@plotkit/core'
import { Axes3D, Chart3D, Scatter3D } from '@plotkit/react'

/** Try `?example=million-3d&points=4000000`. */
const POINTS = Number(new URLSearchParams(location.search).get('points') ?? 1_000_000)
const ARMS = 3

const x = new Float32Array(POINTS)
const y = new Float32Array(POINTS)
const z = new Float32Array(POINTS)
const warmth = new Float32Array(POINTS)

/** A spiral galaxy: arms that wind, thick in the middle. */
for (let i = 0; i < POINTS; i++) {
  const distance = Math.random() ** 1.6
  const arm = ((i % ARMS) / ARMS) * 2 * Math.PI
  const loose = (Math.random() - 0.5) * (Math.random() - 0.5)
  const angle = arm + distance * 7 + loose * 4

  x[i] = Math.cos(angle) * distance * 50
  y[i] = Math.sin(angle) * distance * 50
  z[i] =
    (Math.random() + Math.random() + Math.random() - 1.5) * 12 * Math.exp(-distance * 4)
  warmth[i] = 1 - distance + loose
}

const stars = { x, y, z }

export default function Example() {
  return (
    <Chart3D
      label="A million stars"
      z={[-20, 20]}
      proportions={[1, 1, 0.4]}
      orbit={{ elevationDegrees: 40 }}
    >
      <Axes3D x="Light years (thousands)" />
      <Scatter3D
        data={stars}
        radius={0.8}
        symbol="square"
        values={warmth}
        valueRange={[-0.5, 1.1]}
        ramp={inferno}
      />
    </Chart3D>
  )
}
