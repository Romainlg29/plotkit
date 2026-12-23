import { GridData, inferno } from '@plotkit/core'
import { Axes3D, Chart3D, Surface, useAnimationFrame, useInstance } from '@plotkit/react'

const COLUMNS = 256
const ROWS = 160

/** A tone that slides, with its overtones fading. */
const readLevel = (column: number, step: number): number => {
  const tone = 24 + 10 * Math.sin(step / 30)
  const overtone = Math.max(1, Math.round(column / tone))
  const apart = column - overtone * tone

  return Math.exp(-(apart ** 2) / 14) / overtone ** 0.6 + Math.random() * 0.04
}

/** Returns what adds the next row. */
const createSweep = (levels: GridData) => {
  const row = new Float32Array(COLUMNS)
  let step = 0

  return (): void => {
    for (let column = 0; column < COLUMNS; column++) row[column] = readLevel(column, step)

    // The others move back: only this row goes to the GPU
    levels.appendRow(row)
    step++
  }
}

const Spectrum = () => {
  const levels = useInstance(() => new GridData({ columns: COLUMNS, rows: ROWS }), [])
  const sweep = useInstance(() => createSweep(levels), [levels])

  useAnimationFrame(sweep, { framesPerSecond: 30 })

  return <Surface data={levels} xRange={[0, 24]} ramp={inferno} valueRange={[0, 1.1]} />
}

export default function Example() {
  return (
    <Chart3D
      label="A live spectrum"
      z={[0, 1.4]}
      orbit={{ azimuthDegrees: -25, elevationDegrees: 35 }}
    >
      <Axes3D x={{ title: 'Frequency (kHz)' }} y="Sweep" z="Level" />
      <Spectrum />
    </Chart3D>
  )
}
