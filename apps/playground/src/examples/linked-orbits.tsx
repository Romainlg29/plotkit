import type { AxisView } from '@plotkit/core'
import {
  Axes,
  Axes3D,
  Plot,
  Plot3D,
  PlotCanvas,
  Scatter,
  Scatter3D,
  useAxisView,
  useOrbitView,
} from '@plotkit/react'

const createCloud = (count: number, turn: number) => {
  const [x, y, z] = [
    new Float32Array(count),
    new Float32Array(count),
    new Float32Array(count),
  ]

  for (let i = 0; i < count; i++) {
    const along = Math.random() * 8 - 4

    x[i] = along + (Math.random() - 0.5) * 1.5
    y[i] = Math.sin(along + turn) * 2 + (Math.random() - 0.5) * 1.5
    z[i] = Math.cos(along + turn) * 2 + (Math.random() - 0.5) * 1.5
  }

  return { x, y, z }
}

const before = createCloud(4000, 0)
const after = createCloud(4000, 1.5)
const LIMITS = { x: [-5, 5], y: [-3, 3], z: [-3, 3] } as const

const Pair = ({ x }: { x: AxisView }) => {
  // One orbit for both: turn one and the other follows
  const orbit = useOrbitView({ azimuthDegrees: 20 })

  return (
    <>
      <Plot3D {...LIMITS} x={x} orbit={orbit} region={{ width: 0.5, height: 0.6 }}>
        <Axes3D x="Before" />
        <Scatter3D data={before} fill="#257de0" radius={2.5} />
      </Plot3D>
      <Plot3D
        {...LIMITS}
        x={x}
        orbit={orbit}
        region={{ left: 0.5, width: 0.5, height: 0.6 }}
      >
        <Axes3D x="After" />
        <Scatter3D data={after} fill="#f47230" radius={2.5} />
      </Plot3D>
    </>
  )
}

export default function Example() {
  // Shared with the flat plot: zoom it, and both clouds are cut to its range
  const x = useAxisView({ domain: LIMITS.x })

  return (
    <PlotCanvas label="Two clouds and their map">
      <Pair x={x} />
      <Plot x={x} y={LIMITS.y} region={{ top: 0.6 }}>
        <Axes x="x" y="y" />
        <Scatter data={before} fill="#257de0" radius={1.5} />
        <Scatter data={after} fill="#f47230" radius={1.5} />
      </Plot>
    </PlotCanvas>
  )
}
