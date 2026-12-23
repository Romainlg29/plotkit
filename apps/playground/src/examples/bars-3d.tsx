import { GridData } from '@plotkit/core'
import {
  Axes3D,
  Bars3D,
  Chart3D,
  Crosshair3D,
  Tooltip,
  useCursorValue,
} from '@plotkit/react'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOURS = ['6 h', '9 h', '12 h', '15 h', '18 h', '21 h']
const visits = new GridData({
  columns: DAYS.length,
  rows: HOURS.length,
  values: HOURS.flatMap((_hour, row) =>
    DAYS.map((_day, column) =>
      Math.round(
        (column > 4 ? 90 : 60) +
          70 * Math.exp(-((row - (column > 4 ? 3 : 2)) ** 2) / 2) +
          25 * Math.sin(column * 2 + row),
      ),
    ),
  ),
})
const blues = ['#bcd9f7', '#257de0', '#12386b']

const Readout = () => {
  const value = useCursorValue()

  return (
    <>
      <strong>{value?.z} visits</strong>
      <span>
        {DAYS[value?.x ?? 0]}, {HOURS[value?.y ?? 0]}
      </span>
    </>
  )
}

export default function Example() {
  return (
    <Chart3D label="Visits by day and hour" x={DAYS} y={HOURS}>
      <Axes3D z="Visits" />
      <Bars3D data={visits} ramp={blues} />
      <Crosshair3D />
      <Tooltip className="tooltip">
        <Readout />
      </Tooltip>
    </Chart3D>
  )
}
