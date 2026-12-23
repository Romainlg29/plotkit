import { Area, Grid, Line, Plot, PlotCanvas, PolarAxis } from '@plotkit/react'

const ANGLES = Float64Array.from({ length: 361 }, (_empty, degrees) => degrees)
/** The response of a made-up antenna, in decibels over its floor. */
const createLobe = (towardDegrees: number, sharpness: number) => ({
  x: ANGLES,
  y: ANGLES.map(degrees => 40 * Math.max(0.08, Math.abs(Math.cos(((degrees - towardDegrees) * Math.PI) / 360)) ** sharpness)),
})
const NARROW = createLobe(60, 24)
const WIDE = createLobe(200, 5)

/** x turns clockwise from the top and y goes out from the centre. The marks are those of any other plot. */
export default function PolarPlot() {
  return (
    <PlotCanvas label="Two antenna patterns">
      <Plot x={[0, 360]} y={[0, 40]} projection={{ startDegrees: 0, sweepDegrees: 360 }}>
        <Grid xTicks={12} yTicks={4} />
        <Area data={NARROW} fill="var(--series-1)" opacity={0.25} />
        <Line data={NARROW} stroke="var(--series-1)" width={2} />
        <Area data={WIDE} fill="var(--series-2)" opacity={0.25} />
        <Line data={WIDE} stroke="var(--series-2)" width={2} />
        <PolarAxis xTicks={12} yTicks={4} />
      </Plot>
    </PlotCanvas>
  )
}
