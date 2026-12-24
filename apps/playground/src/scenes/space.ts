import { AxisView, GridData, KeyOrbit, logarithmicScale, OrbitView, PointSeries, SphereShape, toPointSeries, viridis } from '@plotkit/core'
import {
  Axes3DMark,
  AxesMark,
  Bar3DMark,
  Crosshair3DMark,
  Label3DMark,
  Line3DMark,
  Plot,
  Plot3D,
  Scatter3DMark,
  SelectionBox3DMark,
  ScatterMark,
  SurfaceMark,
} from '@plotkit/three'

import { createClusters, createField } from './data.ts'
import type { VanillaScene } from './vanilla.ts'

const createHelix = (count: number, turns: number): { x: Float32Array; y: Float32Array; z: Float32Array } => {
  const [x, y, z] = [new Float32Array(count), new Float32Array(count), new Float32Array(count)]

  for (let i = 0; i < count; i++) {
    const part = i / (count - 1)
    const angle = part * turns * 2 * Math.PI

    x[i] = Math.cos(angle) * (1 - part * 0.6)
    y[i] = Math.sin(angle) * (1 - part * 0.6)
    z[i] = part * 10
  }

  return { x, y, z }
}

const createCube = (count: number): { x: Float32Array; y: Float32Array; z: Float32Array } => {
  const { x, y } = createClusters(count)
  const z = Float32Array.from(x, (value, i) => Math.sin(value) * 2 + Math.cos(y[i]! * 1.5) + (((i * 7919) % 1000) / 1000 - 0.5) * 2)

  return { x, y, z }
}

/** The marks of a 3D plot, drawn on both backends by the browser checks. */
export const spaceScenes: readonly (readonly [string, VanillaScene])[] = [
  [
    'surface',
    {
      title: 'Surface over its map',
      build(canvas) {
        const data = new GridData({ columns: 160, rows: 120, values: createField(160, 120) })
        const ranges = { xRange: [0, 16], yRange: [0, 12] } as const

        canvas.add(
          new Plot3D({ z: [-2, 1] }).add(
            new Axes3DMark({ x: 'East (km)', y: 'North (km)', z: 'Height' }),
            new SurfaceMark({ data, ...ranges, ramp: viridis, lines: 'cells' }),
            new SurfaceMark({ data, ...ranges, ramp: viridis, flatAt: -2 }),
            new Crosshair3DMark(),
          ),
        )
      },
    },
  ],
  [
    'space-scatter',
    {
      title: 'Points in space, beside their map',
      build(canvas, [first, second]) {
        const { x, y, z } = createCube(20_000)
        const [xView, yView] = [new AxisView(), new AxisView()]

        canvas.add(
          new Plot3D({ x: xView, y: yView, region: { width: 0.6 } }).add(
            new Axes3DMark({ x: 'x', y: 'y', z: 'z' }),
            new Scatter3DMark({ data: { x, y, z }, fill: first, radius: 2 }),
            new Crosshair3DMark(),
          ),
          new Plot({ x: xView, y: yView, region: { left: 0.6, width: 0.4 } }).add(
            new AxesMark(),
            new ScatterMark({ data: { x, y }, fill: second, radius: 1.5 }),
          ),
        )
      },
    },
  ],
  [
    'space-selected',
    {
      title: 'Points in space that stand out: in a box, in a sphere, and between two heights',
      build(canvas, [first, second]) {
        const data = createCube(8000)
        const near = toPointSeries(data).findInside(new SphereShape({ center: [30, 30, 0], radius: 12 }))
        const chosen = [{ selectedBox: { x: [20, 45], y: [20, 45] } }, { selected: near }, { filterRange: [0, 1] }] as const

        canvas.add(
          ...chosen.map((options, i) =>
            new Plot3D({ region: { left: i / 3, width: 1 / 3 } }).add(
              new Axes3DMark(),
              new Scatter3DMark({ data, fill: first, radius: 3, ...options }),
              ...('selectedBox' in options ? [new SelectionBox3DMark({ ...options.selectedBox, stroke: second })] : []),
            ),
          ),
        )
      },
    },
  ],
  [
    'space-line',
    {
      title: 'Lines and labels in space',
      build(canvas, [first, second]) {
        const helix = createHelix(2000, 6)

        canvas.add(
          new Plot3D({ x: [-1.2, 1.2], y: [-1.2, 1.2], z: [0, 11] }).add(
            new Axes3DMark({ z: 'Time (s)' }),
            new Line3DMark({ data: helix, stroke: first, width: 4 }),
            new Line3DMark({ data: { ...helix, x: helix.x.map(value => -value), y: helix.y.map(value => -value) }, stroke: second, width: 2 }),
            new Label3DMark({ labels: [{ text: 'Out', x: helix.x.at(-1)!, y: helix.y.at(-1)!, z: 10, offset: [0, -14] }], weight: 600 }),
          ),
        )
      },
    },
  ],
  [
    'space-bars',
    {
      title: 'Bars in space, turned by keys',
      build(canvas, [first]) {
        const values = Array.from({ length: 20 }, (_value, i) => 3 + 2.5 * Math.sin(i * 1.3) + (i % 5) * 0.6)
        const data = new GridData({ columns: 5, rows: 4, values })

        canvas.add(
          new Plot3D({ x: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], y: ['North', 'East', 'South', 'West'], orbit: new OrbitView({ azimuthDegrees: 40 }) }).add(
            new Axes3DMark({ z: 'Orders' }),
            new Bar3DMark({ data, fill: first }),
            new KeyOrbit(),
          ),
        )
      },
    },
  ],
  [
    'space-clear',
    {
      title: 'See-through marks on a logarithmic height',
      build(canvas, [first, second]) {
        const heights = Float32Array.from({ length: 1600 }, (_value, i) => 10 ** (1.5 + Math.sin((i % 40) / 6) + Math.cos(Math.floor(i / 40) / 7)))

        canvas.add(
          new Plot3D({ z: { domain: [0.1, 10_000], scale: logarithmicScale }, orbit: { azimuthDegrees: -50, elevationDegrees: 15 } }).add(
            new Axes3DMark(),
            new SurfaceMark({
              data: new GridData({ columns: 40, rows: 40, values: heights }),
              xRange: [0, 4],
              yRange: [0, 4],
              fill: first,
              opacity: 0.55,
              lines: 'heights',
            }),
            new Scatter3DMark({
              data: [
                [1, 1, 3000],
                [2, 3, 1000],
                [3, 2, 0.5],
              ],
              fill: second,
              radius: 14,
              opacity: 0.6,
            }),
          ),
        )
      },
    },
  ],
  [
    'space-stream',
    {
      title: 'Streams that started over',
      build(canvas, [first, second]) {
        const levels = new GridData({ columns: 64, rows: 40 })
        const trail = new PointSeries({ capacity: 256 })
        const line = new PointSeries({ capacity: 256 })

        canvas.add(
          new Plot3D({ x: [0, 63], y: [0, 39], z: [0, 3] }).add(
            new Axes3DMark(),
            new SurfaceMark({ data: levels, ramp: viridis, valueRange: [0, 1], lines: 'cells' }),
            new Scatter3DMark({ data: trail, fill: second, radius: 3 }),
            new Line3DMark({ data: line, stroke: first, width: 3 }),
          ),
        )

        const append = (step: number): void => {
          levels.appendRow(Float32Array.from({ length: 64 }, (_value, column) => 0.5 + 0.5 * Math.sin(column / 8 + step / 6)))
          for (let i = 0; i < 10; i++) {
            const place = step * 10 + i

            trail.append((place / 10) % 63, 5, 2 + 0.5 * Math.sin(place / 15))
            line.append((place / 10) % 63, 30, 2 + 0.5 * Math.cos(place / 15))
          }
        }

        for (let step = 0; step < 30; step++) append(step)

        // The rest comes after the first frame, as a live source sends it
        setTimeout(() => {
          for (let step = 30; step < 57; step++) append(step)
        }, 200)
      },
    },
  ],
]
