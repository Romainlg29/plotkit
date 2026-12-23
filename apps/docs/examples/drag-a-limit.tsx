import { Area, Axis, Band, DefaultInteractions, Grid, Label, Plot, PlotCanvas, Rule } from '@plotkit/react'
import type { PlotPointerEvent } from '@plotkit/three'
import { useRef, useState } from 'react'

const LOAD = Float32Array.from({ length: 169 }, (_empty, hour) => 48 + 26 * Math.sin(((hour - 8) / 24) * Math.PI * 2) + 8 * Math.sin(hour / 9))
/** How near the line a press grabs it. */
const REACH_PIXELS = 10

/** The plot pans, except when a press starts on the limit: `capture` keeps that pointer for the page. */
export default function DragALimit() {
  const [limit, setLimit] = useState(65)
  const isDragging = useRef(false)

  const grab = (event: PlotPointerEvent) => {
    const [, limitPixels] = event.plot.toPixels(0, limit)

    isDragging.current = Math.abs(limitPixels - event.yPixels) <= REACH_PIXELS
    if (isDragging.current) event.capture()
  }

  return (
    <PlotCanvas label="Load over a week, with a limit to drag">
      <Plot
        x={[0, 168]}
        y={[0, 100]}
        onPointerDown={grab}
        onPointerMove={({ y }) => isDragging.current && setLimit(Math.min(100, Math.max(0, y)))}
        onPointerUp={() => (isDragging.current = false)}
      >
        <Grid lines="y" />
        <Band y={[limit, 100]} fill="var(--series-2)" opacity={0.12} />
        <Area data={LOAD} fill="var(--series-1)" opacity={0.6} baseOpacity={0.05} />
        <Rule y={limit} stroke="var(--series-2)" width={2} />
        <Label text={`Limit: ${limit.toFixed(0)} %`} x={2} y={limit} offset={[0, -10]} align="left" weight={600} />
        <Axis edge="bottom" title="Hour of the week" />
        <Axis edge="left" format={value => `${value} %`} />
        <DefaultInteractions wheelKeys="Mod" />
      </Plot>
    </PlotCanvas>
  )
}
