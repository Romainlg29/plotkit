import { Area, Axes, Band, Chart, Label, Line, Rule } from '@plotkit/react'
import type { PlotPointerEvent } from '@plotkit/three'
import { useRef, useState } from 'react'

const x = Float64Array.from({ length: 301 }, (_value, i) => i / 10)
const y = x.map(time => 45 + 25 * Math.sin(time / 3) + 12 * Math.sin(time * 1.3))
const load = { x, y }

export default function Example() {
  const [limit, setLimit] = useState(60)
  const isDragging = useRef(false)

  const grab = (event: PlotPointerEvent) => {
    const [, limitPixels] = event.plot.toPixels(0, limit)

    if (Math.abs(limitPixels - event.yPixels) > 10) return

    // The pointer is for this drag now, and the chart does not pan
    event.capture()
    isDragging.current = true
  }
  const drag = (event: PlotPointerEvent) => {
    if (isDragging.current) setLimit(Math.min(100, Math.max(0, event.y)))
  }
  const release = () => {
    isDragging.current = false
  }

  return (
    <Chart
      label="A limit to drag"
      x={[0, 30]}
      y={[0, 100]}
      onPointerDown={grab}
      onPointerMove={drag}
      onPointerUp={release}
    >
      <Axes x="Day" grid="y" />
      <Band y={[limit, 100]} fill="#f47230" opacity={0.1} />
      <Area data={load} fill="#257de0" opacity={0.3} baseOpacity={0} />
      <Line data={load} stroke="#257de0" width={2} />
      <Rule y={limit} stroke="#f47230" width={2} />
      <Label
        text={`Limit ${limit.toFixed(0)}%`}
        x={0.4}
        y={limit}
        offset={[0, -10]}
        align="left"
        weight={600}
      />
    </Chart>
  )
}
