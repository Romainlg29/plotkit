import { createVolumeData, inferno, logarithmicScale, sampleVectorField, sampleVectorField3D, type VectorFunction, viridis } from '@plotkit/core'
import {
  Axes3DMark,
  AxesMark,
  ColorBarMark,
  IsosurfaceMark,
  Plot,
  Plot3D,
  PolarAxisMark,
  ScatterMark,
  StreamlineMark,
  TrendMark,
  Vector3DMark,
  VectorMark,
  VolumeMark,
} from '@plotkit/three'

import { createRandom } from './data.ts'
import type { VanillaScene } from './vanilla.ts'

const PLANE = { xRange: [-3, 3], yRange: [-2, 2] } as const
/** Two whirls that turn against each other. */
const flow: VectorFunction = (x, y) => [Math.sin(y * 1.5) + 0.3, Math.cos(x * 1.2)]

const CUBE = { xRange: [-3, 3], yRange: [-3, 3], zRange: [-3, 3] } as const
const waves = createVolumeData((x, y, z) => Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x), {
  ...CUBE,
  columns: 48,
  rows: 48,
  layers: 48,
})
const cloud = createVolumeData(
  (x, y, z) => (x > 2.6 ? Number.NaN : Math.exp(-((x - 1) ** 2) - y * y - z * z) + 0.8 * Math.exp(-2 * ((x + 1.2) ** 2 + (y + 0.5) ** 2 + (z - 0.8) ** 2))),
  { ...CUBE, columns: 40, rows: 40, layers: 40 },
)

/** The charts for measurements and simulations, drawn on both backends by the browser checks. */
export const scienceScenes: readonly (readonly [string, VanillaScene])[] = [
  [
    'arrows',
    {
      title: 'Arrows',
      build(canvas, [first, second]) {
        const around = sampleVectorField((x, y) => [1, y - 0.5], { xRange: [0, 360], yRange: [0, 1], columns: 24, rows: 4 })

        canvas.add(
          new Plot({ region: { width: 0.6 } }).add(
            new AxesMark(),
            new VectorMark({ data: sampleVectorField(flow, { ...PLANE, columns: 18, rows: 12 }), fill: first, width: 2 }),
          ),
          new Plot({ projection: 'polar', x: [0, 360], y: [0, 1], region: { left: 0.6, width: 0.4 } }).add(
            new PolarAxisMark(),
            new VectorMark({ data: around, fill: second, lengths: 'equal', length: 18, pivot: 'middle' }),
          ),
        )
      },
    },
  ],
  [
    'streamlines',
    {
      title: 'Streamlines',
      build(canvas, [first]) {
        canvas.add(
          new Plot({ region: { width: 0.5 } }).add(new AxesMark(), new StreamlineMark({ field: flow, ...PLANE, stroke: first, density: 18 })),
          new Plot({ region: { left: 0.5, width: 0.5 } }).add(
            new AxesMark(),
            new StreamlineMark({ field: flow, ...PLANE, ramp: viridis, width: 2, density: 14 }),
            new ColorBarMark({ title: 'Speed' }),
          ),
        )
      },
    },
  ],
  [
    'trends',
    {
      title: 'Trends',
      build(canvas, [first, second, third]) {
        const random = createRandom(4)
        const x = Array.from({ length: 80 }, (_value, i) => 1 + i / 4)
        const straight = { x, y: x.map(value => 4 + value * 0.6 + (random() - 0.5) * 5) }
        const curved = { x, y: x.map(value => 3 * value ** 1.4 * Math.exp((random() - 0.5) * 0.8)) }

        canvas.add(
          new Plot({ region: { width: 0.5 } }).add(
            new AxesMark(),
            new ScatterMark({ data: straight, fill: first, opacity: 0.6 }),
            new TrendMark({ data: straight, stroke: first, confidence: 0.95, xRange: [0, 28] }),
            new TrendMark({ data: straight, stroke: second, method: 'local', span: 0.3, dash: [6, 4] }),
          ),
          new Plot({ x: { scale: logarithmicScale }, y: { scale: logarithmicScale }, region: { left: 0.5, width: 0.5 } }).add(
            new AxesMark(),
            new ScatterMark({ data: curved, fill: first }),
            new TrendMark({ data: curved, stroke: third, method: 'power', confidence: 0.99 }),
          ),
        )
      },
    },
  ],
  [
    'isosurfaces',
    {
      title: 'Isosurfaces',
      build(canvas, [first]) {
        canvas.add(
          new Plot3D({ proportions: [1, 1, 1], region: { width: 0.5 } }).add(
            new Axes3DMark(),
            new IsosurfaceMark({ data: waves, ...CUBE, levels: [0.3], fill: first }),
          ),
          new Plot3D({ proportions: [1, 1, 1], x: [3, -3], region: { left: 0.5, width: 0.5 } }).add(
            new Axes3DMark(),
            new IsosurfaceMark({ data: cloud, ...CUBE, levels: [0.1, 0.4, 0.8], opacity: [0.3, 0.4, 1], ramp: inferno }),
          ),
        )
      },
    },
  ],
  [
    'volume',
    {
      title: 'A volume as a fog, and its highest values',
      build(canvas, [first]) {
        canvas.add(
          new Plot3D({ proportions: [1, 1, 1], region: { width: 0.5 } }).add(
            new Axes3DMark({ color: first }),
            new VolumeMark({ data: cloud, ...CUBE, ramp: inferno }),
          ),
          new Plot3D({ proportions: [1, 1, 0.6], x: [0, 3], region: { left: 0.5, width: 0.5 } }).add(
            new Axes3DMark(),
            new VolumeMark({ data: cloud, ...CUBE, mode: 'maximum' }),
          ),
        )
      },
    },
  ],
  [
    'space-arrows',
    {
      title: 'Arrows in space',
      build(canvas, [first]) {
        const area = { xRange: [-1, 1], yRange: [-1, 1], zRange: [0, 1], columns: 7, rows: 7, layers: 4 } as const

        canvas.add(
          new Plot3D({ region: { width: 0.5 } }).add(
            new Axes3DMark(),
            new Vector3DMark({ data: sampleVectorField3D((x, y, z) => [-y, x, z / 2], area), fill: first }),
          ),
          new Plot3D({ region: { left: 0.5, width: 0.5 } }).add(
            new Axes3DMark(),
            new Vector3DMark({ data: sampleVectorField3D((x, y, z) => [x, y, 0.3 - z], area), ramp: viridis, lengths: 'equal', opacity: 0.7 }),
          ),
        )
      },
    },
  ],
]
