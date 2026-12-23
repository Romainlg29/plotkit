import { Area, Axis, Band, Grid, Label, Line, Plot, PlotCanvas, Rule } from '@plotkit/react'
import type { PlotPointerEvent } from '@plotkit/three'
import { useRef, useState } from 'react'

const x = Float64Array.from({ length: 301 }, (_value, i) => i / 10)
const y = x.map(time => 45 + 25 * Math.sin(time / 3) + 12 * Math.sin(time * 1.3))
const DATA = { x, y }
const REACH_PIXELS = 8

/** A limit to drag: the plot gives the pointer to whoever captures it. */
export const DragThreshold = () => {
  const [limit, setLimit] = useState(60)
  const isDragging = useRef(false)

  const grab = (event: PlotPointerEvent): void => {
    if (Math.abs(event.plot.toPixels(0, limit)[1] - event.yPixels) > REACH_PIXELS) return

    event.capture()
    isDragging.current = true
  }
  const drag = (event: PlotPointerEvent): void => {
    if (isDragging.current) setLimit(Math.min(100, Math.max(0, event.y)))
  }
  const release = (): void => {
    isDragging.current = false
  }

  return (
    <PlotCanvas label="Load with a limit to drag">
      <Plot x={[0, 30]} y={[0, 100]} onPointerDown={grab} onPointerMove={drag} onPointerUp={release}>
        <Grid lines="y" />
        <Band y={[limit, 100]} fill="var(--series-2)" opacity={0.1} />
        <Area data={DATA} fill="var(--series-1)" opacity={0.3} baseOpacity={0} />
        <Line data={DATA} stroke="var(--series-1)" width={2} />
        <Rule y={limit} stroke="var(--series-2)" width={2} />
        <Label text={`Limit ${limit.toFixed(0)}%`} x={0.4} y={limit} offset={[0, -10]} align="left" weight={600} />
        <Axis edge="bottom" title="Day" />
        <Axis edge="left" />
      </Plot>
    </PlotCanvas>
  )
}
