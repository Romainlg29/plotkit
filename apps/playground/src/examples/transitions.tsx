import { Bars, Chart, Labels, Line, useAxisView } from '@plotkit/react'
import { useState } from 'react'

const years = [2023, 2024, 2025, 2026]
const signups = {
  Brest: [12, 31, 44, 58],
  Lyon: [38, 34, 40, 41],
  Paris: [52, 47, 36, 49],
  Lille: [25, 40, 52, 46],
  Nice: [44, 22, 28, 33],
}
const colors = ['#257de0', '#f47230', '#00a884', '#8b5cf6', '#e0488b']
const names = Object.keys(signups)

const rank = (year: number) =>
  Object.values(signups)
    .map((values, i) => ({ name: names[i]!, value: values[year]!, color: colors[i]! }))
    .sort((left, right) => left.value - right.value)

/** The bars and their names follow each city to its new place. */
export default function Example() {
  const [year, setYear] = useState(0)
  const cities = rank(year)
  // What makes a bar the same bar when it changes places
  const transition = { seconds: 0.8, keys: cities.map(city => city.name) }
  const time = useAxisView({ domain: [0, 3], transition: true })

  return (
    <div className="stack">
      <div className="toolbar">
        {years.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={i === year}
            onClick={() => {
              setYear(i)
              // The other chart glides to the year and the one before
              time.setRange(Math.max(0, i - 1), Math.max(1, i))
            }}
          >
            {name}
          </button>
        ))}
        <button type="button" onClick={() => time.reset()}>
          All years
        </button>
      </div>
      <Chart label="Sign-ups by city" x={[0, 65]} y={[-0.5, 4.5]} interactive={false}>
        <Bars
          data={cities.map(city => city.value)}
          fills={cities.map(city => city.color)}
          direction="across"
          cornerRadius={5}
          transition={{ ...transition, appear: true }}
        />
        <Labels
          labels={cities.map(({ name, value }, i) => ({
            text: `${name} ${value}`,
            x: value,
            y: i,
            offset: [8, 0],
          }))}
          align="left"
          weight={600}
          transition={transition}
        />
      </Chart>
      <Chart label="Sign-ups over the years" x={time} y={[0, 65]}>
        {names.map((name, i) => (
          <Line
            key={name}
            data={signups[name as keyof typeof signups]}
            stroke={colors[i]!}
            width={2}
          />
        ))}
      </Chart>
    </div>
  )
}
