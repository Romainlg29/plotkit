import {
  Axes,
  Axis,
  Bars,
  Candlesticks,
  Crosshair,
  Grid,
  Plot,
  PlotCanvas,
  useAxisView,
  useCursor,
  WheelZoom,
  DragPan,
  DoubleClickReset,
} from '@plotkit/react'

const COUNT = 120
const x = Array.from({ length: COUNT }, (_value, i) => i)
const steps = x.map(
  i => Math.sin(i / 9) * 1.1 + Math.sin(i * 1.7) * 1.6 + Math.cos(i * 3.1) * 1.2,
)
const close = steps.map(
  (_step, i) => 100 + steps.slice(0, i + 1).reduce((sum, step) => sum + step, 0),
)
const open = close.map((_value, i) => close[i - 1] ?? 100)
const high = close.map(
  (value, i) => Math.max(value, open[i]!) + 0.6 + Math.abs(Math.sin(i * 5.3)) * 2,
)
const low = close.map(
  (value, i) => Math.min(value, open[i]!) - 0.6 - Math.abs(Math.cos(i * 4.7)) * 2,
)
const volume = steps.map(step => 20 + Math.abs(step) * 14)
const fills = close.map((value, i) => (value >= open[i]! ? '#16a34a' : '#dc2626'))

const MARGIN = { left: 48, right: 12 }

export default function Example() {
  // One view and one cursor for both plots: they move together
  const days = useAxisView()
  const cursor = useCursor()

  return (
    <PlotCanvas label="Prices and volume">
      <Plot x={days} cursor={cursor} region={{ height: 0.56 }} margin={MARGIN}>
        <Grid />
        <Candlesticks data={{ x, open, high, low, close }} />
        <Axis edge="left" />
        <Crosshair />
        <WheelZoom axes="x" />
        <DragPan axes="x" />
        <DoubleClickReset />
      </Plot>
      <Plot x={days} cursor={cursor} region={{ top: 0.58 }} margin={MARGIN}>
        <Axes x="Day" grid="y" y={{ ticks: 2 }} />
        <Bars data={volume} fills={fills} opacity={0.6} />
        <WheelZoom axes="x" />
        <DragPan axes="x" />
      </Plot>
    </PlotCanvas>
  )
}
