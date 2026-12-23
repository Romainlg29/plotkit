import { Area, Axes, Band, Chart, DragSelect, Line } from '@plotkit/react'
import { useState } from 'react'

const price = Float32Array.from({ length: 2000 }, (_value, i) => 50 + 12 * Math.sin(i / 160) + 5 * Math.sin(i / 31) + 2 * Math.sin(i / 7))

export default function Example() {
  const [range, setRange] = useState<readonly [number, number]>([400, 900])

  return (
    <div className="example-stack">
      <Chart label="The part selected" x={range} y={[25, 75]} style={{ height: '65%' }}>
        <Axes />
        <Line data={price} stroke="var(--series-1)" width={2} />
      </Chart>
      <Chart label="Everything: drag to select" y={[25, 75]} style={{ height: '35%', cursor: 'crosshair' }}>
        <Area data={price} base={25} fill="var(--series-1)" opacity={0.2} />
        <Line data={price} stroke="var(--series-1)" opacity={0.7} />
        <Band x={range} fill="var(--series-2)" opacity={0.2} />
        <Axes x="Drag here to choose what is shown above" grid="none" />
        <DragSelect axes="x" fill="var(--series-2)" onSelect={({ x }) => x !== null && setRange(x)} />
      </Chart>
    </div>
  )
}
