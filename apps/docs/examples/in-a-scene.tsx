import { Axis, Grid, Line } from '@plotkit/react'
import { ScenePlot } from '@plotkit/react/fiber'
import { Canvas } from '@react-three/fiber'

const TEMPERATURE = Float32Array.from({ length: 2000 }, (_empty, i) => 60 + 25 * Math.sin(i / 160) + 6 * Math.sin(i / 11))

/** A plot on a panel beside other objects. It is made of three.js meshes, so the camera and the depth apply to it. */
export default function InAScene() {
  return (
    <Canvas camera={{ position: [0, 0.2, 3.7], fov: 45 }} frameloop="demand">
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 5, 4]} intensity={2.5} />
      <mesh position={[1.7, -0.2, 0]} rotation={[0.4, 0.6, 0]}>
        <boxGeometry args={[1.1, 1.1, 1.1]} />
        <meshStandardMaterial color="#257de0" />
      </mesh>
      <ScenePlot width={420} height={260} scale={0.0078} position={[-2.5, -1, 0]} rotation={[0, 0.45, 0]} x={[0, 1999]} y={[0, 100]} ink="#8a8a8a">
        <Grid />
        <Line data={TEMPERATURE} stroke="#f47230" width={2} />
        <Axis edge="bottom" />
        <Axis edge="left" />
      </ScenePlot>
    </Canvas>
  )
}
