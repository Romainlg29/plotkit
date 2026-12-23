import { Axis, Grid, Line } from '@plotkit/react'
import { ScenePlot } from '@plotkit/react/fiber'
import { Canvas } from '@react-three/fiber'

const DATA = Float32Array.from({ length: 2000 }, (_value, i) => 5 + 3 * Math.sin(i / 90) + Math.sin(i / 7))
const CAMERA = { position: [0, 0, 4] as [number, number, number], fov: 45 }

/** The same marks on a panel of a 3D scene. */
export const InScene = () => (
  <Canvas camera={CAMERA} frameloop="demand">
    <ScenePlot width={420} height={260} scale={0.0085} position={[-1.9, -1.1, 0]} rotation={[0, 0.5, 0]} x={[0, 1999]} y={[0, 10]} ink="#888888">
      <Grid />
      <Line data={DATA} stroke="#257de0" width={2} />
      <Axis edge="bottom" />
      <Axis edge="left" />
    </ScenePlot>
  </Canvas>
)
