import { Axes, Chart, Labels, Scatter } from '@plotkit/react'

const cities = [
  { name: 'Rennes', rent: 13.4, income: 23.9, people: 0.22, color: '#00b894' },
  { name: 'Nantes', rent: 13.9, income: 25.4, people: 0.32, color: '#00b894' },
  { name: 'Lyon', rent: 15.8, income: 25.6, people: 0.52, color: '#257de0' },
  { name: 'Lille', rent: 15.2, income: 20.1, people: 0.24, color: '#f4a930' },
  { name: 'Marseille', rent: 14.3, income: 20.4, people: 0.87, color: '#f47230' },
  { name: 'Bordeaux', rent: 14.9, income: 23.2, people: 0.26, color: '#257de0' },
  { name: 'Toulouse', rent: 13.3, income: 22.3, people: 0.5, color: '#f4a930' },
]

export default function Example() {
  return (
    <Chart label="Rent, income and size (illustrative)" x={[12.5, 16.5]} y={[18, 28]}>
      <Axes x="Rent (€ per m²)" y="Income (k€ a year)" />
      <Scatter
        data={{
          x: cities.map(({ rent }) => rent),
          y: cities.map(({ income }) => income),
        }}
        radius={30}
        sizes={cities.map(({ people }) => Math.sqrt(people))}
        fills={cities.map(({ color }) => color)}
        stroke="white"
        strokeWidth={1.5}
        opacity={0.75}
      />
      <Labels
        labels={cities.map(({ name, rent, income }) => ({
          text: name,
          x: rent,
          y: income,
        }))}
        weight={600}
      />
    </Chart>
  )
}
