import { Axes, Bars, Chart, Labels } from '@plotkit/react'

// The first name is at the bottom
const languages = ['Rust', 'Go', 'C#', 'Java', 'SQL', 'Python', 'TypeScript']
const share = [13, 14, 27, 30, 51, 52, 58]

export default function Example() {
  return (
    <Chart label="Languages in use" x={[0, 65]} y={languages} interactive={false}>
      <Axes x={{ format: value => `${value}%` }} grid="x" />
      <Bars
        data={share}
        direction="across"
        barWidth={0.65}
        cornerRadius={5}
        fill="#257de0"
      />
      <Labels
        labels={share.map((value, i) => ({
          text: `${value}%`,
          x: value,
          y: i,
          offset: [8, 0],
        }))}
        align="left"
        weight={600}
      />
    </Chart>
  )
}
