import { GridData, viridis } from '@plotkit/core'
import { Axes3DMark, Chart3D, SurfaceMark } from '@plotkit/three'

const SIZE = 128

/** Puts a surface in an element that has a height. Returns what takes it away again. */
export const mount = (container: HTMLElement): (() => void) => {
  const values = new Float32Array(SIZE * SIZE)
  const water = new GridData({ columns: SIZE, rows: SIZE })
  const chart = new Chart3D({ container, label: 'A ripple', z: [-1, 1], proportions: [1, 1, 0.35] })

  chart.add(new Axes3DMark({ x: 'x', y: 'y' }), new SurfaceMark({ data: water, ramp: viridis, valueRange: [-0.6, 0.6] }))

  chart.canvas.onFrame(seconds => {
    for (let i = 0; i < values.length; i++) {
      const columnsAway = (i % SIZE) - SIZE / 2
      const rowsAway = Math.floor(i / SIZE) - SIZE / 2
      const distance = Math.sqrt(columnsAway ** 2 + rowsAway ** 2)

      values[i] = (Math.sin(distance / 4 - seconds * 4) * 8) / (distance + 12)
    }

    // The surface draws in this frame
    water.setValues(values)
  })

  return () => chart.dispose()
}
