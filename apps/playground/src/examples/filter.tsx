import { viridis } from '@plotkit/core'
import { Axes, Chart, Scatter } from '@plotkit/react'
import { useState } from 'react'

const COUNT = 500_000

/** Points on the arms of a spiral, with how far each is from the middle. */
const createSpiral = () => {
  const x = new Float32Array(COUNT)
  const y = new Float32Array(COUNT)
  const values = new Float32Array(COUNT)

  for (let i = 0; i < COUNT; i++) {
    const distance = Math.sqrt(Math.random()) * 100
    const spread = (Math.random() + Math.random() - 1) * 0.9
    const angle = distance / 18 + ((i % 3) * Math.PI * 2) / 3 + spread

    x[i] = Math.cos(angle) * distance
    y[i] = Math.sin(angle) * distance
    values[i] = distance
  }

  return { x, y, values }
}

const points = createSpiral()

export default function Example() {
  const [furthest, setFurthest] = useState(70)

  return (
    <div className="stack">
      <label>
        Up to {furthest} from the middle{' '}
        <input
          type="range"
          min={5}
          max={100}
          value={furthest}
          onChange={event => setFurthest(event.target.valueAsNumber)}
        />
      </label>
      <Chart
        label="Half a million points"
        x={[-100, 100]}
        y={[-100, 100]}
        style={{ flex: 1, minHeight: 0 }}
      >
        <Axes />
        <Scatter
          data={points}
          radius={0.8}
          opacity={0.6}
          ramp={viridis}
          valueRange={[0, 100]}
          filterRange={[0, furthest]}
        />
      </Chart>
    </div>
  )
}
