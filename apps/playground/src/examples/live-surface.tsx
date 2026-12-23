import { GridData, inferno } from '@plotkit/core'
import { Axes3D, Chart3D, Surface, useInstance } from '@plotkit/react'
import { useEffect } from 'react'

const COLUMNS = 256
const ROWS = 160

/** A tone that slides, with its overtones fading. */
const readLevel = (column: number, step: number): number => {
  const tone = 24 + 10 * Math.sin(step / 30)
  const overtone = Math.max(1, Math.round(column / tone))
  const apart = column - overtone * tone

  return Math.exp(-(apart ** 2) / 14) / overtone ** 0.6 + Math.random() * 0.04
}

export default function Example() {
  const levels = useInstance(() => new GridData({ columns: COLUMNS, rows: ROWS }), [])

  useEffect(() => {
    const row = new Float32Array(COLUMNS)
    let step = 0
    const timer = setInterval(() => {
      // The others move back: only this row goes to the GPU
      levels.appendRow(row.map((_level, column) => readLevel(column, step)))
      step += 1
    }, 33)

    return () => clearInterval(timer)
  }, [levels])

  return (
    <Chart3D
      label="A live spectrum"
      z={[0, 1.4]}
      orbit={{ azimuthDegrees: -25, elevationDegrees: 35 }}
    >
      <Axes3D x={{ title: 'Frequency (kHz)' }} y="Sweep" z="Level" />
      <Surface data={levels} xRange={[0, 24]} ramp={inferno} valueRange={[0, 1.1]} />
    </Chart3D>
  )
}
