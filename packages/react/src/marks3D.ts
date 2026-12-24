import {
  Axes3DMark,
  type Axes3DMarkOptions,
  Bar3DMark,
  type Bar3DMarkOptions,
  Crosshair3DMark,
  type Crosshair3DMarkOptions,
  IsosurfaceMark,
  type IsosurfaceMarkOptions,
  Label3DMark,
  type Label3DMarkOptions,
  Line3DMark,
  type Line3DMarkOptions,
  Scatter3DMark,
  type Scatter3DMarkOptions,
  SelectionBox3DMark,
  type SelectionBox3DMarkOptions,
  SurfaceMark,
  type SurfaceMarkOptions,
  Vector3DMark,
  type Vector3DMarkOptions,
  VolumeMark,
  type VolumeMarkOptions,
} from '@plotkit/three'

import { createMarkComponent } from './createMarkComponent.js'

/**
 * What a 3D chart stands in: lines on the walls behind the data, values and a title along each axis. They change sides as it turns.
 *
 * @example
 * ```tsx
 * import { GridData } from '@plotkit/core'
 * import { Axes3D, Chart3D, Surface } from '@plotkit/react'
 * const loads = new GridData({ columns: 3, rows: 2, values: [1, 2, 1, 3, 5, 2] })
 * const chart = (
 *   <Chart3D>
 *     <Axes3D x="Hour" y="Day" z={{ title: 'Load', format: value => `${value} kW` }} />
 *     <Surface data={loads} />
 *   </Chart3D>
 * )
 * ```
 */
export const Axes3D = /* @__PURE__ */ createMarkComponent('Axes3D', (options: Axes3DMarkOptions) => new Axes3DMark(options))

/**
 * A grid of heights as a surface. With `flatAt`, the same grid lies flat at a height, as a map under it.
 *
 * @example
 * ```tsx
 * import { GridData, viridis } from '@plotkit/core'
 * import { Chart3D, Surface } from '@plotkit/react'
 * const heights = new GridData({ columns: 3, rows: 2, values: [1, 2, 1, 3, 5, 2] })
 * const chart = (
 *   <Chart3D>
 *     <Surface data={heights} ramp={viridis} lines="cells" />
 *     <Surface data={heights} ramp={viridis} flatAt={0} />
 *   </Chart3D>
 * )
 * ```
 */
export const Surface = /* @__PURE__ */ createMarkComponent('Surface', (options: SurfaceMarkOptions) => new SurfaceMark(options))

/**
 * A ball at each point of space, a million of them if you like. `ramp` colours them by height, or by `values`.
 *
 * @example
 * ```tsx
 * import { inferno } from '@plotkit/core'
 * import { Chart3D, Scatter3D } from '@plotkit/react'
 * const chart = (
 *   <Chart3D>
 *     <Scatter3D data={{ x: [1, 2, 3], y: [4, 1, 7], z: [2, 2, 5] }} radius={5} ramp={inferno} />
 *   </Chart3D>
 * )
 * ```
 */
export const Scatter3D = /* @__PURE__ */ createMarkComponent('Scatter3D', (options: Scatter3DMarkOptions) => new Scatter3DMark(options))

/**
 * A line through points of space, as wide near as far. Give it a `PointSeries` with a `capacity` for a trail that goes on.
 *
 * @example
 * ```tsx
 * import { Chart3D, Line3D } from '@plotkit/react'
 * const chart = (
 *   <Chart3D>
 *     <Line3D data={[[0, 0, 0], [1, 2, 1], [3, 2, 4]]} stroke="#38bdf8" width={3} />
 *   </Chart3D>
 * )
 * ```
 */
export const Line3D = /* @__PURE__ */ createMarkComponent('Line3D', (options: Line3DMarkOptions) => new Line3DMark(options))

/**
 * Bars that stand on the floor, from points or from the cells of a grid.
 *
 * @example
 * ```tsx
 * import { GridData } from '@plotkit/core'
 * import { Bars3D, Chart3D } from '@plotkit/react'
 * const orders = new GridData({ columns: 3, rows: 2, values: [3, 5, 2, 4, 1, 6] })
 * const chart = (
 *   <Chart3D>
 *     <Bars3D data={orders} fill="#38bdf8" />
 *   </Chart3D>
 * )
 * ```
 */
export const Bars3D = /* @__PURE__ */ createMarkComponent('Bars3D', (options: Bar3DMarkOptions) => new Bar3DMark(options))

/**
 * Texts at points of space, which face the reader and keep their size.
 *
 * @example
 * ```tsx
 * import { Chart3D, Labels3D } from '@plotkit/react'
 * const chart = (
 *   <Chart3D>
 *     <Labels3D labels={[{ text: 'Summit', x: 4, y: 6, z: 9, offset: [0, -10] }]} weight={600} />
 *   </Chart3D>
 * )
 * ```
 */
export const Labels3D = /* @__PURE__ */ createMarkComponent('Labels3D', (options: Label3DMarkOptions) => new Label3DMark(options))

/**
 * Lines from what the reader points at to the walls behind it.
 *
 * @example
 * ```tsx
 * import { Chart3D, Crosshair3D, Scatter3D } from '@plotkit/react'
 * const chart = (
 *   <Chart3D>
 *     <Scatter3D data={[[1, 2, 3], [2, 1, 5]]} />
 *     <Crosshair3D />
 *   </Chart3D>
 * )
 * ```
 */
export const Crosshair3D = /* @__PURE__ */ createMarkComponent('Crosshair3D', (options: Crosshair3DMarkOptions) => new Crosshair3DMark(options))

/**
 * An arrow at each of some points in space: a flow, a magnetic field. They are round, lit, and keep their size in pixels.
 *
 * @example
 * ```tsx
 * import { sampleVectorField3D, viridis } from '@plotkit/core'
 * import { Axes3D, Chart3D, Vectors3D } from '@plotkit/react'
 * const area = { xRange: [-1, 1], yRange: [-1, 1], zRange: [0, 1], columns: 8, rows: 8, layers: 4 } as const
 * const flow = sampleVectorField3D((x, y, z) => [-y, x, 0.3 * z], area)
 * const chart = (
 *   <Chart3D>
 *     <Axes3D />
 *     <Vectors3D data={flow} ramp={viridis} />
 *   </Chart3D>
 * )
 * ```
 */
export const Vectors3D = /* @__PURE__ */ createMarkComponent('Vectors3D', (options: Vector3DMarkOptions) => new Vector3DMark(options))

/**
 * Surfaces through a volume where its values are the same: the shape of a tissue in a scan, or of a field. A slider may move their `levels`.
 *
 * @example
 * ```tsx
 * import { createVolumeData } from '@plotkit/core'
 * import { Axes3D, Chart3D, Isosurfaces } from '@plotkit/react'
 * const area = { xRange: [-2, 2], yRange: [-2, 2], zRange: [-2, 2] } as const
 * const cloud = createVolumeData((x, y, z) => Math.exp(-x * x - y * y - z * z), { ...area, columns: 48, rows: 48, layers: 48 })
 * const chart = (
 *   <Chart3D>
 *     <Axes3D />
 *     <Isosurfaces data={cloud} {...area} levels={[0.2, 0.6]} opacity={[0.3, 1]} />
 *   </Chart3D>
 * )
 * ```
 */
export const Isosurfaces = /* @__PURE__ */ createMarkComponent('Isosurfaces', (options: IsosurfaceMarkOptions) => new IsosurfaceMark(options))

/**
 * Values through space as a coloured fog, thicker where they are higher. `opacities` picks the values that show, `mode="maximum"` the highest
 * on each line of sight.
 *
 * @example
 * ```tsx
 * import { createVolumeData, inferno } from '@plotkit/core'
 * import { Axes3D, Chart3D, Volume } from '@plotkit/react'
 * const area = { xRange: [-2, 2], yRange: [-2, 2], zRange: [-2, 2] } as const
 * const cloud = createVolumeData((x, y, z) => Math.exp(-x * x - y * y - z * z), { ...area, columns: 64, rows: 64, layers: 64 })
 * const chart = (
 *   <Chart3D>
 *     <Axes3D />
 *     <Volume data={cloud} {...area} ramp={inferno} opacities={[0, 0.1, 1]} />
 *   </Chart3D>
 * )
 * ```
 */
export const Volume = /* @__PURE__ */ createMarkComponent('Volume', (options: VolumeMarkOptions) => new VolumeMark(options))

/**
 * A box to drag and resize in a 3D chart. Give what `onChange` says to the `selectedBox` of a scatter, which follows at no cost, or to
 * `findInside` for the points. Beside the box a drag turns the chart, with `<DefaultInteractions>` after it.
 *
 * @example
 * ```tsx
 * import { Chart3D, DefaultInteractions, Scatter3D, SelectionBox3D } from '@plotkit/react'
 * import type { SelectionBox } from '@plotkit/three'
 * import { useState } from 'react'
 * const START: SelectionBox = { x: [2, 5], y: [2, 5], z: [2, 5] }
 * const Picker = ({ points }: { points: [number, number, number][] }) => {
 *   const [box, setBox] = useState(START)
 *   return (
 *     <Chart3D>
 *       <Scatter3D data={points} selectedBox={box} />
 *       <SelectionBox3D {...START} onChange={setBox} />
 *       <DefaultInteractions />
 *     </Chart3D>
 *   )
 * }
 * ```
 */
export const SelectionBox3D = /* @__PURE__ */ createMarkComponent('SelectionBox3D', (options: SelectionBox3DMarkOptions) => new SelectionBox3DMark(options))
