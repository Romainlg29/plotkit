import { GridData } from '@plotkit/core'
import { Axes3D, Chart3D, Surface } from '@plotkit/react'

const SIZE = 256
const land = ['#2b6c8f', '#5fa777', '#c9c27a', '#a5764b', '#f7f4ee']

/** Waves of ever smaller size, each turned a little. */
const readHeight = (x: number, y: number): number => {
  let height = 0

  for (let wave = 0; wave < 6; wave++) {
    const size = 2 ** wave
    const angle = wave * 1.7
    const across = x * Math.cos(angle) + y * Math.sin(angle)
    const along = y * Math.cos(angle) - x * Math.sin(angle)

    height +=
      (Math.sin(across * size * 3 + wave) * Math.cos(along * size * 2.6)) / size ** 1.5
  }

  return Math.max(0, 700 + height * 1100)
}

const values = Float32Array.from({ length: SIZE * SIZE }, (_value, i) =>
  readHeight((i % SIZE) / SIZE, Math.floor(i / SIZE) / SIZE),
)
const heights = new GridData({ columns: SIZE, rows: SIZE, values })
const place = { data: heights, xRange: [0, 12], yRange: [0, 12], ramp: land } as const

export default function Example() {
  return (
    <Chart3D
      label="A landscape over its map"
      z={[-2000, 2600]}
      orbit={{ azimuthDegrees: 35, elevationDegrees: 30 }}
    >
      <Axes3D x="East (km)" y="North (km)" z="Height (m)" />
      <Surface {...place} lines="heights" stroke="#00000055" />
      <Surface {...place} flatAt={-2000} lines="heights" stroke="#00000055" />
    </Chart3D>
  )
}
