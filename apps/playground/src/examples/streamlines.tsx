import { viridis } from '@plotkit/core'
import { Axes, Chart, Shapes, Streamlines, useAnimationFrame } from '@plotkit/react'
import type { StreamlineMark } from '@plotkit/three'
import { useRef } from 'react'

const area = { xRange: [-4, 4], yRange: [-2, 2] } as const
const PIXELS_PER_SECOND = 40

/** Air that flows past a pole with a radius of 1; there is none inside it. */
const readWind = (x: number, y: number) => {
  const squared = x * x + y * y

  if (squared < 1) return [Number.NaN, Number.NaN] as const

  return [1 - (x * x - y * y) / squared ** 2, (-2 * x * y) / squared ** 2] as const
}

/** Around the pole: x and y in turn. */
const pole = Array.from({ length: 73 }, (_point, i) => {
  const angle = (i / 72) * 2 * Math.PI

  return [Math.cos(angle), Math.sin(angle)]
}).flat()

/** Dashes that move along the lines: they are traced once. */
const Wind = () => {
  const mark = useRef<StreamlineMark>(null)
  const change = useRef({ dashOffset: 0 })

  useAnimationFrame(seconds => {
    change.current.dashOffset = -seconds * PIXELS_PER_SECOND
    mark.current?.setOptions(change.current)
  })

  return (
    <Streamlines
      ref={mark}
      field={readWind}
      {...area}
      density={30}
      ramp={viridis}
      width={2}
      dash={[14, 6]}
      arrows={false}
    />
  )
}

export default function Example() {
  return (
    <Chart label="Air flowing past a pole" x={[-4, 4]} y={[-2, 2]} aspect={1}>
      <Axes grid="none" />
      <Wind />
      <Shapes shapes={[[[pole]]]} fill="#8b93a1" />
    </Chart>
  )
}
