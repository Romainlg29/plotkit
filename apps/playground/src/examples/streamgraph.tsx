import { categoryColors, stackLayers } from '@plotkit/core'
import { Area, Axes, Chart } from '@plotkit/react'

const weeks = Array.from({ length: 53 }, (_value, week) => week)
const genres = ['Rock', 'Jazz', 'Electro', 'Folk', 'Classical'].map((name, i) => ({
  name,
  plays: weeks.map(
    week =>
      6 +
      26 * Math.exp(-(((week - 8 - i * 9) / 8) ** 2)) +
      5 * Math.sin(week / (4 + i) + i * 2),
  ),
}))

// The layers sit around the middle in place of zero: the first one, which is not drawn, lifts them
const totals = weeks.map(week => genres.reduce((sum, { plays }) => sum + plays[week]!, 0))
const layers = stackLayers(genres.map(({ plays }) => plays)).map(({ data, base }) => ({
  data: { x: data.x, y: weeks.map(week => data.y[week]! - totals[week]! / 2) },
  base: weeks.map(week => base[week]! - totals[week]! / 2),
}))

export default function Example() {
  return (
    <Chart label="Plays by genre">
      <Axes x="Week" y={{ format: value => `${Math.abs(value)}` }} grid="x" />
      {layers.map(({ data, base }, i) => (
        <Area
          key={genres[i]!.name}
          data={data}
          base={base}
          fill={categoryColors[i]}
          opacity={0.85}
          curve="smooth"
        />
      ))}
    </Chart>
  )
}
