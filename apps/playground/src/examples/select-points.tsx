import type { PickedParts } from '@plotkit/core'
import {
  Axes,
  Chart,
  ClickSelect,
  DefaultInteractions,
  LassoSelect,
  Scatter,
} from '@plotkit/react'
import { useState } from 'react'

const COUNT = 20_000
const noise = () => Math.random() + Math.random() + Math.random() - 1.5

const points = { x: new Float32Array(COUNT), y: new Float32Array(COUNT) }

for (let i = 0; i < COUNT; i++) {
  const group = i % 3

  points.x[i] = [30, 55, 75][group]! + noise() * 18
  points.y[i] = [60, 30, 65][group]! + noise() * 18
}

export default function Example() {
  const [selected, setSelected] = useState<readonly number[] | null>(null)
  const selectInside = ([first]: readonly PickedParts[]) =>
    setSelected(first?.indices ?? null)

  return (
    <div className="stack">
      <p>
        {selected === null
          ? 'Click a point, or hold Shift and draw around some.'
          : `${selected.length.toLocaleString('en')} selected`}
      </p>
      <Chart
        label="Points to select"
        x={[0, 100]}
        y={[0, 100]}
        style={{ flex: 1, minHeight: 0 }}
      >
        <Axes />
        <Scatter data={points} radius={2.5} fill="#257de0" selected={selected} />
        <LassoSelect keys="Shift" stroke="#f47230" onSelect={selectInside} />
        <ClickSelect onSelect={part => setSelected(part && [part.index])} />
        <DefaultInteractions />
      </Chart>
    </div>
  )
}
