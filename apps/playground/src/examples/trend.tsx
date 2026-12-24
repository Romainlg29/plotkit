import { Axes, Chart, Scatter, Trend } from '@plotkit/react'
import { useState } from 'react'

const COUNT = 160
const methods = {
  'A line': { method: 'linear' },
  'A curve': { method: 'polynomial', degree: 3 },
  'What is near': { method: 'local', span: 0.3 },
} as const

type MethodName = keyof typeof methods

/** Fuel used at different speeds, with some scatter. */
const createTrips = () => {
  const x = new Float64Array(COUNT)
  const y = new Float64Array(COUNT)

  for (let i = 0; i < COUNT; i++) {
    const speed = 30 + Math.random() * 110
    const noise = (Math.random() + Math.random() - 1) * 1.6

    x[i] = speed
    y[i] = 5 + ((speed - 75) / 28) ** 2 + noise
  }

  return { x, y }
}

const trips = createTrips()

export default function Example() {
  const [name, setName] = useState<MethodName>('A curve')

  return (
    <div className="stack">
      <label>
        Trend{' '}
        <select
          value={name}
          onChange={event => setName(event.target.value as MethodName)}
        >
          {Object.keys(methods).map(option => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
      <Chart
        label="Fuel used at different speeds"
        x={[25, 150]}
        style={{ flex: 1, minHeight: 0 }}
      >
        <Axes x="Speed (km/h)" y="Litres per 100 km" />
        <Scatter data={trips} radius={3} fill="#257de0" opacity={0.5} />
        <Trend data={trips} {...methods[name]} stroke="#f47230" confidence={0.95} />
      </Chart>
    </div>
  )
}
