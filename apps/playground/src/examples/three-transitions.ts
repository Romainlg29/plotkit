import { GridData } from '@plotkit/core'
import { Axes3DMark, Chart3D, SurfaceMark } from '@plotkit/three'

const SIZE = 60

const createHills = (count: number) =>
  new GridData({
    columns: SIZE,
    rows: SIZE,
    values: Array.from({ length: SIZE * SIZE }, (_value, i) => {
      const [x, y] = [(i % SIZE) / SIZE, Math.floor(i / SIZE) / SIZE]

      return Math.sin(x * Math.PI * count) * Math.cos(y * Math.PI * count)
    }),
  })

/** Every two seconds the surface takes another shape and turns a little. */
export default function example(container: HTMLElement) {
  const chart = new Chart3D({
    container,
    label: 'A surface that changes',
    z: [-1.2, 1.2],
    orbit: { elevationDegrees: 35, transition: { seconds: 1 } },
  })
  const surface = new SurfaceMark({
    data: createHills(1),
    lines: 'cells',
    transition: { seconds: 1 },
  })
  let count = 1

  chart.add(new Axes3DMark(), surface)
  const timer = setInterval(() => {
    count = (count % 4) + 1
    surface.setOptions({ data: createHills(count) })
    chart.plot.orbit.turnBy(30, 0, true)
  }, 2000)

  return () => {
    clearInterval(timer)
    chart.dispose()
  }
}
