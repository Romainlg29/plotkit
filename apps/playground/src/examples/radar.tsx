import { Area, Chart, Grid, Line, PolarAxis } from '@plotkit/react'

const skills = ['Speed', 'Range', 'Comfort', 'Safety', 'Price', 'Space']
const first = [8, 6, 7, 9, 4, 6]
const second = [5, 9, 6, 7, 8, 7]

/** The first point again at the end, a turn further, closes the shape. */
const close = (values: number[]) => ({
  x: [...values.keys(), values.length],
  y: [...values, values[0]!],
})
const cars = [
  { data: close(first), color: '#257de0' },
  { data: close(second), color: '#f47230' },
]

export default function Example() {
  return (
    <Chart
      label="Two cars compared"
      x={skills}
      y={[0, 10]}
      projection={{ startDegrees: -30 }}
      interactive={false}
    >
      <Grid />
      {cars.map(({ data, color }) => (
        <Area key={color} data={data} fill={color} opacity={0.2} />
      ))}
      {cars.map(({ data, color }) => (
        <Line key={color} data={data} stroke={color} width={2.5} />
      ))}
      <PolarAxis yTicks={4} />
    </Chart>
  )
}
