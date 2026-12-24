import { createVolumeData } from '@plotkit/core'
import { Axes3DMark, Chart3D, IsosurfaceMark } from '@plotkit/three'

const area = { xRange: [-6, 6], yRange: [-6, 6], zRange: [-6, 6] } as const

/** Waves that cross: where they add up to nothing is a single surface with holes everywhere. */
const waves = createVolumeData(
  (x, y, z) =>
    Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x),
  { ...area, columns: 90, rows: 90, layers: 90 },
)

export default function draw(container: HTMLElement) {
  const chart = new Chart3D({ container, label: 'A gyroid', proportions: [1, 1, 1] })

  chart.add(
    new Axes3DMark(),
    new IsosurfaceMark({ data: waves, ...area, levels: [0], fill: '#257de0' }),
  )

  return () => chart.dispose()
}
