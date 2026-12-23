import { createOrbitInteractions, GridData, KeyOrbit, viridis } from '@plotkit/core'
import { Axes3DMark, Chart3D, Crosshair3DMark, SurfaceMark } from '@plotkit/three'

const SIZE = 120
const values = Float32Array.from({ length: SIZE * SIZE }, (_value, i) => {
  const x = ((i % SIZE) / (SIZE - 1)) * 2 - 1
  const y = (Math.floor(i / SIZE) / (SIZE - 1)) * 2 - 1

  return x ** 3 - 3 * x * y ** 2
})

export default function draw(container: HTMLElement) {
  const chart = new Chart3D({
    container,
    label: 'A saddle',
    orbit: { azimuthDegrees: 55 },
  })

  chart.add(
    new Axes3DMark({ x: 'x', y: 'y', z: 'z' }),
    new SurfaceMark({
      data: new GridData({ columns: SIZE, rows: SIZE, values }),
      xRange: [-1, 1],
      yRange: [-1, 1],
      ramp: viridis,
      lines: 'cells',
    }),
    new Crosshair3DMark(),
    // The arrows turn it, next to what the pointer does by default
    ...createOrbitInteractions(),
    new KeyOrbit(),
  )

  return () => chart.dispose()
}
