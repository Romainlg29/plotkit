import { Area, Axes, Chart, Crosshair, DefaultInteractions, Line, RangeSlider, useAxisView } from '@plotkit/react'

let level = 50
const price = Float32Array.from({ length: 100_000 }, (_value, i) => (level += Math.sin(i / 9000) * 0.002 + (Math.random() - 0.5) * 0.3))

// The same room on the sides lines the two charts up
const margin = { left: 56, right: 16 }

export default function Example() {
  const x = useAxisView()

  return (
    <div className="example-stack">
      <Chart label="The part shown" x={x} margin={margin} style={{ height: '72%' }}>
        <Axes y="Price" />
        <Line data={price} stroke="var(--series-1)" />
        <Crosshair lines="x" />
        <DefaultInteractions axes="x" />
      </Chart>
      <Chart label="All of it: drag the handles, or the range between them" margin={{ ...margin, top: 4, bottom: 8 }} style={{ height: '28%' }}>
        <Area data={price} fill="var(--series-1)" opacity={0.2} />
        <Line data={price} stroke="var(--series-1)" opacity={0.7} />
        <RangeSlider view={x} stroke="var(--series-2)" />
      </Chart>
    </div>
  )
}
