import { GridData, viridis } from '@plotkit/core'
import { Axes3DMark, Chart3D, SurfaceMark } from '@plotkit/three'

const SIZE = 128

/** Puts a surface in an element that has a height. Returns what takes it away again. */
export const mount = (container: HTMLElement): (() => void) => {
  const values = new Float32Array(SIZE * SIZE)
  const water = new GridData({ columns: SIZE, rows: SIZE })
  const chart = new Chart3D({ container, label: 'A ripple', z: [-1, 1], proportions: [1, 1, 0.35] })

  chart.add(new Axes3DMark({ x: 'x', y: 'y' }), new SurfaceMark({ data: water, ramp: viridis, valueRange: [-0.6, 0.6] }))

  let request = requestAnimationFrame(function ripple(now) {
    for (let i = 0; i < values.length; i++) {
      const distance = Math.hypot((i % SIZE) - SIZE / 2, Math.floor(i / SIZE) - SIZE / 2)

      values[i] = (Math.sin(distance / 4 - now / 250) * 8) / (distance + 12)
    }

    // The surface draws at the next frame
    water.setValues(values)
    request = requestAnimationFrame(ripple)
  })

  return () => {
    cancelAnimationFrame(request)
    chart.dispose()
  }
}
