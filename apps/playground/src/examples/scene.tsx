import { Axes, Line } from '@plotkit/react'
import { ScenePlot } from '@plotkit/react/fiber'
import { Canvas } from '@react-three/fiber'

const signal = Float32Array.from(
  { length: 2000 },
  (_value, i) => 5 + 3 * Math.sin(i / 90) + Math.sin(i / 7),
)

export default function Example() {
  return (
    <Canvas camera={{ position: [0, 0, 4], fov: 45 }} frameloop="demand">
      <ScenePlot
        width={420}
        height={260}
        scale={0.0085}
        position={[-1.9, -1.1, 0]}
        rotation={[0, 0.5, 0]}
        y={[0, 10]}
        ink="#888888"
      >
        <Axes />
        <Line data={signal} stroke="#257de0" width={2} />
      </ScenePlot>
    </Canvas>
  )
}
