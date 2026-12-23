import { createBusinessTimeScale } from '@plotkit/core'
import {
  Axes,
  Candlesticks,
  Chart,
  Crosshair,
  DoubleClickReset,
  DragPan,
  WheelZoom,
} from '@plotkit/react'

const DAY = 86_400_000
const HOLIDAYS = ['2026-11-26', '2026-12-25']

// A price for each day the exchange opened
const x = Array.from(
  { length: 85 },
  (_value, i) => Date.UTC(2026, 9, 1) + i * DAY,
).filter(
  day =>
    ![0, 6].includes(new Date(day).getUTCDay()) &&
    !HOLIDAYS.includes(new Date(day).toISOString().slice(0, 10)),
)
const close = x.map(
  (_day, i) => 100 + 9 * Math.sin(i / 8) + 3 * Math.sin(i * 1.7) + i / 5,
)
const open = close.map((_value, i) => close[i - 1] ?? 100)
const high = close.map(
  (value, i) => Math.max(value, open[i]!) + 1 + Math.abs(Math.sin(i * 5.3)),
)
const low = close.map(
  (value, i) => Math.min(value, open[i]!) - 1 - Math.abs(Math.cos(i * 4.7)),
)

// Weekends and these holidays take no room
const days = { scale: createBusinessTimeScale({ timeZone: 'utc', holidays: HOLIDAYS }) }

export default function Example() {
  return (
    <Chart label="Daily prices, without weekends" x={days}>
      <Axes y="Price" />
      <Candlesticks data={{ x, open, high, low, close }} />
      <Crosshair />
      <WheelZoom axes="x" />
      <DragPan axes="x" />
      <DoubleClickReset />
    </Chart>
  )
}
