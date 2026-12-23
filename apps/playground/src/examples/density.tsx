import { inferno } from '@plotkit/core'
import { Axes, Chart, Density, Tooltip, useCursorValue } from '@plotkit/react'
import type { DensityMark } from '@plotkit/three'
import { type RefObject, useRef } from 'react'

const COUNT = 2_000_000

/** Where a point goes when it follows the same rule over and over: the Clifford attractor. */
const createAttractor = () => {
  const x = new Float32Array(COUNT)
  const y = new Float32Array(COUNT)

  for (let i = 1; i < COUNT; i++) {
    x[i] = Math.sin(-1.4 * y[i - 1]!) + Math.cos(-1.4 * x[i - 1]!)
    y[i] = Math.sin(1.6 * x[i - 1]!) + 0.7 * Math.cos(1.6 * y[i - 1]!)
  }

  return { x, y }
}

const points = createAttractor()

const Count = ({ density }: { density: RefObject<DensityMark | null> }) => {
  const value = useCursorValue()
  const count = value === null ? 0 : (density.current?.readCount(value.x, value.y) ?? 0)

  return <>{count.toLocaleString()} points here</>
}

export default function Example() {
  const density = useRef<DensityMark>(null)

  return (
    <Chart label="The density of two million points">
      <Axes grid="none" />
      <Density ref={density} data={points} ramp={inferno} />
      <Tooltip className="tooltip">
        <Count density={density} />
      </Tooltip>
    </Chart>
  )
}
