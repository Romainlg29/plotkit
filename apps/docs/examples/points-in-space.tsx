import { inferno } from '@plotkit/core'
import { Axes3D, Chart3D, Crosshair3D, Scatter3D, Tooltip, useHit, useOrbitView } from '@plotkit/react'

const engines = Array.from({ length: 300 }, (_empty, i) => {
  const size = 1 + Math.random() * 5
  const weight = 800 + size * 260 + (Math.random() - 0.5) * 500

  return { name: `Engine ${i + 1}`, size, weight, consumption: 2 + size * 0.9 + weight / 500 + (Math.random() - 0.5) * 2 }
})
const points = engines.map(({ size, weight, consumption }) => [size, weight, consumption] as const)

const Name = () => {
  const engine = engines[useHit()?.index ?? 0]!

  return (
    <>
      <strong>{engine.name}</strong> {engine.consumption.toFixed(1)} l
    </>
  )
}

export default function Engines() {
  const orbit = useOrbitView({ azimuthDegrees: 35 })

  return (
    <>
      <Chart3D label="Consumption by size and weight" orbit={orbit}>
        <Axes3D x="Size (l)" y="Weight (kg)" z="Consumption (l)" />
        <Scatter3D data={points} ramp={inferno} valueRange={[2, 16]} radius={5} />
        <Crosshair3D />
        <Tooltip className="example-tooltip">
          <Name />
        </Tooltip>
      </Chart3D>
      <button type="button" style={{ position: 'absolute', top: 8, right: 8 }} onClick={() => orbit.turnBy(45)}>
        Turn
      </button>
    </>
  )
}
