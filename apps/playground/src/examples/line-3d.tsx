import { PointSeries } from '@plotkit/core'
import {
  Axes3D,
  Chart3D,
  Line3D,
  Scatter3D,
  useAnimationFrame,
  useInstance,
} from '@plotkit/react'

const STEPS_PER_FRAME = 4
const STEP = 0.006

/** Two paths that start a hair apart. */
const STARTS = [
  { color: '#257de0', start: [1, 1, 20] },
  { color: '#f47230', start: [1, 1.001, 20] },
] as const

/** Returns what adds the next points of a path. */
const createWalk = (
  start: readonly [number, number, number],
  trail: PointSeries,
  head: PointSeries,
) => {
  let [x, y, z] = start

  return (): void => {
    for (let i = 0; i < STEPS_PER_FRAME; i++) {
      const towardX = 10 * (y - x)
      const towardY = x * (28 - z) - y
      const towardZ = x * y - (8 / 3) * z

      x += towardX * STEP
      y += towardY * STEP
      z += towardZ * STEP
      trail.append(x, y, z)
    }

    head.append(x, y, z)
  }
}

const Path = ({
  color,
  start,
}: {
  color: string
  start: readonly [number, number, number]
}) => {
  // The oldest points leave as new ones come
  const trail = useInstance(() => new PointSeries({ capacity: 2048 }), [])
  const head = useInstance(() => new PointSeries({ capacity: 1 }), [])

  const walk = useInstance(() => createWalk(start, trail, head), [start, trail, head])

  // As fast on a screen that shows 120 frames a second
  useAnimationFrame(walk, { framesPerSecond: 60 })

  return (
    <>
      <Line3D data={trail} stroke={color} width={2} />
      <Scatter3D data={head} fill={color} radius={7} />
    </>
  )
}

export default function Example() {
  return (
    <Chart3D
      label="Two paths of the Lorenz system"
      x={[-25, 25]}
      y={[-30, 30]}
      z={[0, 50]}
    >
      <Axes3D x="x" y="y" z="z" />
      {STARTS.map(path => (
        <Path key={path.color} {...path} />
      ))}
    </Chart3D>
  )
}
