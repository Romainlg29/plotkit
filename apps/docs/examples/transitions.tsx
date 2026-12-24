import { Bars, Chart, Labels } from '@plotkit/react'
import { useState } from 'react'

const FIRST = { Brest: 12, Nice: 25, Lyon: 38, Paris: 52 }
const SECOND = { Nice: 22, Paris: 37, Lyon: 44, Brest: 58 }

/** Bars that follow each city to its new place. */
export default function Transitions() {
  const [cities, setCities] = useState<Record<string, number>>(FIRST)
  const names = Object.keys(cities)
  const values = Object.values(cities)
  const transition = { seconds: 0.8, keys: names }

  return (
    <Chart label="Sign-ups by city" x={[0, 70]} y={[-0.5, 3.5]} interactive={false}>
      <Bars data={values} direction="across" fill="var(--series-1)" cornerRadius={4} transition={transition} />
      <Labels labels={values.map((value, i) => ({ text: `${names[i]} ${value}`, x: value, y: i, offset: [8, 0] }))} align="left" transition={transition} />
      <button type="button" style={{ position: 'absolute', top: 8, right: 8 }} onClick={() => setCities(cities === FIRST ? SECOND : FIRST)}>
        Another year
      </button>
    </Chart>
  )
}
