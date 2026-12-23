import { SampleSeries } from '@plotkit/core'
import { Axes, Line, useInstance, usePlot } from '@plotkit/react'
import { ScenePlot } from '@plotkit/react/fiber'
import { Canvas, useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Mesh } from 'three'

const SECONDS_SHOWN = 6

/** A cube that turns, and a line that follows its height. */
const Cube = ({ heights }: { heights: SampleSeries }) => {
  const mesh = useRef<Mesh>(null)
  const elapsed = useRef(0)

  useFrame((_state, delta) => {
    elapsed.current += delta
    const height = Math.sin(elapsed.current * 2) * Math.cos(elapsed.current * 0.7)

    mesh.current!.position.y = height * 0.8
    mesh.current!.rotation.y += delta
    heights.append(elapsed.current, height)
  })

  return (
    <mesh ref={mesh} position={[1.6, 0, 0]} rotation={[0.4, 0, 0]}>
      <boxGeometry args={[0.7, 0.7, 0.7]} />
      <meshStandardMaterial color="#f47230" />
    </mesh>
  )
}

const Trace = ({ heights }: { heights: SampleSeries }) => {
  const plot = usePlot()

  // Fiber's own loop: the plot draws with the rest of the scene
  useFrame(() => {
    const newest = heights.length === 0 ? 0 : heights.getX(heights.length - 1)

    if (newest > SECONDS_SHOWN) plot.x.setRange(newest - SECONDS_SHOWN, newest)
  })

  return <Line data={heights} stroke="#257de0" width={2} />
}

export default function Example() {
  const heights = useInstance(() => new SampleSeries({ capacity: 2000 }), [])

  return (
    <Canvas camera={{ position: [0, 0, 4], fov: 45 }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 5, 4]} intensity={2.5} />
      <Cube heights={heights} />
      <ScenePlot
        width={400}
        height={260}
        scale={0.0075}
        position={[-2.3, -1, 0]}
        rotation={[0, 0.4, 0]}
        x={{ domain: [0, SECONDS_SHOWN], clamp: false }}
        y={[-1, 1]}
        ink="#888888"
      >
        <Axes x="Time (s)" y="Height" />
        <Trace heights={heights} />
      </ScenePlot>
    </Canvas>
  )
}
