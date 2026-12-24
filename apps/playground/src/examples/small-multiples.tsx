import { pickColumns } from '@plotkit/core'
import {
  Axes,
  Crosshair,
  DefaultInteractions,
  Line,
  Rule,
  SmallMultiples,
} from '@plotkit/react'

/** Mean temperatures of each month, in degrees Celsius. */
const CITIES = {
  Brest: [7, 7, 9, 10, 13, 15, 17, 17, 16, 13, 10, 8],
  Lyon: [3, 5, 9, 12, 16, 20, 23, 22, 18, 14, 8, 4],
  Nice: [9, 9, 12, 14, 18, 21, 24, 25, 21, 17, 13, 10],
  Oslo: [-4, -3, 1, 6, 12, 16, 18, 17, 12, 6, 1, -3],
  Cairo: [14, 15, 18, 22, 26, 28, 29, 29, 27, 24, 19, 15],
  Quito: [15, 15, 15, 15, 15, 15, 15, 16, 16, 15, 15, 15],
}
// One list of rows, as an API gives them
const rows = Object.entries(CITIES).flatMap(([city, values]) =>
  values.map((temperature, i) => ({ city, month: i + 1, temperature })),
)

/** One chart per city. Zoom or point at any: the others follow. */
export default function Example() {
  return (
    <SmallMultiples data={rows} by="city" label="Temperatures of six cities">
      {({ data }) => (
        <>
          <Axes x="Month" y="Temperature (°C)" />
          <Rule y={0} stroke="#38bdf8" dash={[4, 4]} />
          <Line
            data={pickColumns(data, { x: 'month', y: 'temperature' })}
            stroke="#f97316"
            width={2}
          />
          <Crosshair />
          <DefaultInteractions axes="x" />
        </>
      )}
    </SmallMultiples>
  )
}
