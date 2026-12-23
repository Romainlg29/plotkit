import { Axes, Chart, ErrorBars, Line, Scatter } from '@plotkit/react'

const dose = [1, 2, 3, 4, 5, 6, 7, 8]
const response = [4, 9, 17, 29, 41, 50, 54, 56]
const spread = [2, 3, 5, 6, 6, 5, 4, 4]

export default function Example() {
  return (
    <Chart label="Response to a dose" x={[0, 9]} y={[0, 70]}>
      <Axes x="Dose (mg)" y="Response (%)" grid="y" />
      <Line
        data={{ x: dose, y: response }}
        stroke="#257de0"
        opacity={0.4}
        width={2}
        curve="smooth"
      />
      <ErrorBars
        data={{
          x: dose,
          low: response.map((value, i) => value - spread[i]!),
          high: response.map((value, i) => value + spread[i]!),
        }}
        stroke="#257de0"
      />
      <Scatter
        data={{ x: dose, y: response }}
        symbol="diamond"
        fill="#257de0"
        stroke="white"
        strokeWidth={2}
        radius={6}
      />
    </Chart>
  )
}
