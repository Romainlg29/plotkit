import { createVolumeData, inferno } from '@plotkit/core'
import { Axes3D, Chart3D, Volume } from '@plotkit/react'
import { useState } from 'react'

const area = { xRange: [-1, 1], yRange: [-1, 1], zRange: [-1, 1] } as const

/** A cloud where an electron is likely to be: two lobes, and a ring around them. */
const cloud = createVolumeData(
  (x, y, z) => {
    const [across, away, up] = [x * 11, y * 11, z * 11]
    const squared = across * across + away * away + up * up
    const wave = (3 * up * up - squared) * Math.exp(-Math.sqrt(squared) / 1.7)

    return Math.sqrt(wave * wave)
  },
  { ...area, columns: 96, rows: 96, layers: 96 },
)

/** How much each value hides, from the lowest to the highest. */
const FOG = [0, 0.05, 0.25, 0.6, 1]

export default function Example() {
  const [isHighest, setIsHighest] = useState(false)

  return (
    <div className="stack">
      <label>
        <input
          type="checkbox"
          checked={isHighest}
          onChange={event => setIsHighest(event.target.checked)}
        />{' '}
        Only the highest value on each line of sight
      </label>
      <Chart3D
        label="Where an electron is likely to be"
        proportions={[1, 1, 1]}
        style={{ flex: 1, minHeight: 0 }}
      >
        <Axes3D />
        <Volume
          data={cloud}
          {...area}
          ramp={inferno}
          opacities={FOG}
          mode={isHighest ? 'maximum' : 'fog'}
        />
      </Chart3D>
    </div>
  )
}
