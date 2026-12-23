import { Axes, Chart, Crosshair, Line, Tooltip, useNearestSample } from '@plotkit/react'

const days = Array.from({ length: 31 }, (_value, day) => day + 1)
const visits = { x: days, y: days.map(day => 420 + day * 14 + 130 * Math.sin(day / 2.6)) }
const returning = {
  x: days,
  y: days.map(day => 180 + day * 9 + 60 * Math.cos(day / 3.1)),
}

const Readout = () => {
  const visit = useNearestSample(visits)
  const back = useNearestSample(returning)

  return (
    <>
      <strong>Day {visit?.x}</strong>
      <span>{visit?.y.toFixed(0)} visits</span>
      <span>{back?.y.toFixed(0)} returning</span>
    </>
  )
}

export default function Example() {
  return (
    <Chart label="Visits a day">
      <Axes x="Day" y="Visits" grid="y" />
      <Line data={returning} stroke="#f47230" width={2.5} />
      <Line data={visits} stroke="#257de0" width={2.5} />
      <Crosshair lines="x" />
      <Tooltip className="tooltip">
        <Readout />
      </Tooltip>
    </Chart>
  )
}
