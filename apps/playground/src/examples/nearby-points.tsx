import { SphereShape, toPointSeries } from '@plotkit/core'
import {
  Axes3D,
  Chart3D,
  ClickSelect,
  DragOrbit,
  Scatter3D,
  WheelZoom,
} from '@plotkit/react'
import { useMemo, useState } from 'react'

const COUNT = 20_000
const noise = () => Math.random() + Math.random() + Math.random() - 1.5

const list = (spread: number) =>
  Float32Array.from({ length: COUNT }, () => noise() * spread)
const stars = toPointSeries({ x: list(40), y: list(40), z: list(25) })

const findNear = (index: number, radius: number): number[] => {
  const center = [stars.x[index]!, stars.y[index]!, stars.z[index]!] as const

  return stars.findInside(new SphereShape({ center, radius }))
}

export default function Example() {
  const [center, setCenter] = useState<number | null>(null)
  const [radius, setRadius] = useState(8)
  const near = useMemo(
    () => (center === null ? null : findNear(center, radius)),
    [center, radius],
  )

  return (
    <div className="stack">
      <p>
        <label>
          Within {radius} light years{' '}
          <input
            type="range"
            min={2}
            max={30}
            value={radius}
            onChange={event => setRadius(Number(event.target.value))}
          />
        </label>{' '}
        {near === null
          ? 'Click a star.'
          : `${(near.length - 1).toLocaleString('en')} neighbours`}
      </p>
      <Chart3D label="Stars around one" style={{ flex: 1, minHeight: 0 }}>
        <Axes3D x="Light years" />
        <Scatter3D data={stars} radius={3} fill="#257de0" selected={near} />
        <ClickSelect onSelect={part => setCenter(part?.index ?? null)} />
        <DragOrbit />
        <WheelZoom />
      </Chart3D>
    </div>
  )
}
