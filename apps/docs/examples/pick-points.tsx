import { Axis, Grid, Plot, PlotCanvas, Scatter } from '@plotkit/react'
import type { PlotPointerEvent, ScatterMark } from '@plotkit/three'
import { useRef, useState } from 'react'

const COUNT = 20_000
/** A made-up bell curve around a value. */
const createCloud = (center: number, width: number) =>
  Float32Array.from({ length: COUNT }, () => center + (Math.random() + Math.random() + Math.random() + Math.random() - 2) * width)

const POINTS = { x: createCloud(50, 34), y: createCloud(50, 30) }

/** Twenty thousand points. Point at one to pick it. */
export default function PickPoints() {
  const scatter = useRef<ScatterMark>(null)
  const [picked, setPicked] = useState<number | null>(null)

  const pick = ({ xPixels, yPixels }: PlotPointerEvent) => setPicked(scatter.current?.findAt(xPixels, yPixels) ?? null)
  const selection = picked === null ? [] : [[POINTS.x[picked]!, POINTS.y[picked]!] as const]

  return (
    <>
      <PlotCanvas label="Points to pick">
        <Plot x={[0, 100]} y={[0, 100]} onPointerMove={pick} gestures={{ wheel: 'with-control' }}>
          <Grid />
          <Scatter ref={scatter} data={POINTS} radius={2} fill="var(--series-1)" opacity={0.4} />
          <Scatter data={selection} radius={7} fill="var(--series-2)" stroke="white" strokeWidth={2} />
          <Axis edge="bottom" />
          <Axis edge="left" />
        </Plot>
      </PlotCanvas>
      <output className="example-panel">
        {picked === null ? 'Point at a dot' : `Point ${picked}: ${POINTS.x[picked]!.toFixed(1)}, ${POINTS.y[picked]!.toFixed(1)}`}
      </output>
    </>
  )
}
