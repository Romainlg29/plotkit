---
name: draw-3d-charts
description: >
  Use when drawing 3D charts with three.js and no framework: surfaces, height maps, 3D scatters and point clouds, paths and
  trajectories, 3D bars, selecting or filtering points in space, live waterfalls, turning with the mouse or keys, picking a point, or 3D plots that turn together.
metadata:
  purpose: 'Documents the 3D part of @plotkit/three: Chart3D, Plot3D, its marks, OrbitView, picking and marks of your own.'
  type: framework
  framework: 'three'
  library: '@plotkit/three'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/three/src/Plot3D.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/SurfaceMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/Scatter3DMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/SelectionBox3DMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/Axes3DMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/Mark3D.ts'
  - 'Romainlg29/plotkit:packages/core/src/OrbitView.ts'
  - 'Romainlg29/plotkit:packages/core/src/PointSeries.ts'
  - 'Romainlg29/plotkit:packages/core/src/interactions/orbit.ts'
requires:
  - '@plotkit/three#draw-charts'
---

# Draw 3D charts with three.js

A `Chart3D` is a `Chart` with a third axis: x and y along the floor, z up. Views, data, interactions and canvases are the same.

## Setup

```ts
import { GridData, viridis } from '@plotkit/core'
import { Axes3DMark, Chart3D, Crosshair3DMark, SurfaceMark } from '@plotkit/three'

declare const values: Float32Array
const heights = new GridData({ columns: 200, rows: 100, values })
// The container needs a height of its own
export const chart = new Chart3D({ container: document.querySelector<HTMLElement>('#chart')!, label: 'Terrain' })

chart.add(
  new Axes3DMark({ x: 'East (km)', y: 'North (km)', z: { title: 'Height', format: value => `${value} m` } }),
  new SurfaceMark({ data: heights, xRange: [0, 20], yRange: [0, 10], ramp: viridis, lines: 'cells' }),
  new Crosshair3DMark(),
)
```

The axes fit what the marks draw, or take `x`, `y` and `z` as a flat chart does. `proportions: [1, 1, 0.6]` is the shape of the box, and
`perspective` how much larger near things look, from 0 to 0.9. It draws when something changes: never write a render loop for it.

## Marks

| Mark | Draws |
| --- | --- |
| `SurfaceMark` | A grid of heights: `ramp` or `fill`, `lines` (`'cells'` or `'heights'`), `shading`, `opacity`; `flatAt` lays it flat as a map |
| `Scatter3DMark` | A ball at each point, or a `symbol`, with `sizes` and `fills` per point, or a `ramp` by height or by `values` |
| `Line3DMark` | A line through points, `width` in pixels |
| `Bar3DMark` | A bar per point, or per cell of a `GridData`; `barWidth` may be `[x, y]` |
| `Label3DMark` | Texts at points, facing the reader |
| `Vector3DMark`, `IsosurfaceMark`, `VolumeMark` | Fields and volumes: see `scientific-charts` |
| `Axes3DMark` | Lines on the walls behind, values and titles, which change sides as the plot turns. Add it first |
| `SelectionBox3DMark` | A box to drag and resize, to select what is in it |
| `Crosshair3DMark` | Lines from what the pointer is on to the walls |

A surface takes a `GridData`: `columns` along x, `rows` along y. Give it `xRange` and `yRange`, the values of its first and last
column and row. The others take `{ x, y, z }` arrays, `[x, y, z]` triples or a `PointSeries`. A NaN leaves its point out, breaks a
line, or makes a hole.

## Core patterns

### Turn, zoom and move

Dragging turns the plot, the right button or Shift moves it, the wheel and two fingers zoom, a double click resets. Adding an
interaction replaces these, as in a flat plot, and the same ones work: `WheelZoom`, `PinchZoom`, `DragPan`, `KeyZoom`, `KeyPan`,
`KeyReset`, `DoubleClickReset`. Two are for 3D:

```ts
import { createOrbitInteractions, DragOrbit, KeyOrbit, KeyZoom, WheelZoom } from '@plotkit/core'
import { Plot3D } from '@plotkit/three'

// Every one bound by you
export const own = new Plot3D().add(
  new DragOrbit({ button: 'middle' }),
  new KeyOrbit({ left: 'a', right: 'd', up: 'w', down: 's' }),
  new WheelZoom({ keys: 'z' }),
  // One axis: the data moves in the box
  new KeyZoom({ axes: 'x' }),
)
// The default ones, and yours
export const more = new Plot3D().add(...createOrbitInteractions({ wheelKeys: 'Mod' }), new KeyOrbit())
```

### Where it is seen from

`plot.orbit` is an `OrbitView`: `turnTo(azimuthDegrees, elevationDegrees)`, `turnBy`, `zoomBy`, `panBy`, `reset`. Share one between plots
and they turn together. A flat `Plot` on the same canvas can share `plot.x`, `plot.y` and the cursor:

```ts
import { AxisView, OrbitView } from '@plotkit/core'
import { AxesMark, Axes3DMark, Plot, Plot3D, PlotCanvas, Scatter3DMark, ScatterMark } from '@plotkit/three'

declare const cloud: { x: Float32Array; y: Float32Array; z: Float32Array }
const orbit = new OrbitView({ azimuthDegrees: 45, elevationDegrees: 30, minimumElevationDegrees: 0 })
const x = new AxisView()
const canvas = new PlotCanvas({ container: document.querySelector<HTMLElement>('#chart')! })

canvas.add(
  new Plot3D({ x, orbit, region: { width: 0.6 } }).add(new Axes3DMark(), new Scatter3DMark({ data: cloud })),
  new Plot({ x, region: { left: 0.6 } }).add(new AxesMark(), new ScatterMark({ data: cloud })),
)
```

### What the pointer is on

`plot.cursor` holds `x`, `y` and `z` of the nearest thing under the pointer, and `plot.hit` its `mark` and `index`. The plot looks for it
only while something follows the cursor, so subscribe to it. Pointer events carry the same `hit`:

```ts
import { Plot3D, Scatter3DMark } from '@plotkit/three'

declare const rows: { name: string; at: readonly [number, number, number] }[]
declare const showName: (name: string | undefined) => void
const plot = new Plot3D().add(new Scatter3DMark({ data: rows.map(row => row.at), radius: 6 }))

plot.cursor.subscribe(() => showName(plot.hit === null ? undefined : rows[plot.hit.index]?.name))
plot.addEventListener('plotclick', ({ hit }) => console.log(hit?.index))
```

`plot.toPixels(x, y, z)` places HTML over a point.

### Let some points stand out

A `Scatter3DMark` fades all points but some, or leaves them out:

- `selected`: their numbers, as `findInside`, a `LassoSelect` or a `ClickSelect` gives them.
- `selectedBox: { x: [0, 5], z: [1, 2] }`: those in a part of space. Moving it costs nothing, whatever the size of the data.
- `filterRange: [low, high]`: only those whose height, or number in `values`, is in between. Moving it costs nothing either.

```ts
import { ClickSelect, createOrbitInteractions, SphereShape, toPointSeries } from '@plotkit/core'
import { Plot3D, Scatter3DMark } from '@plotkit/three'

declare const cloud: { x: Float32Array; y: Float32Array; z: Float32Array }
const series = toPointSeries(cloud)
const points = new Scatter3DMark({ data: series })
const findNear = (index: number): number[] =>
  series.findInside(new SphereShape({ center: [cloud.x[index]!, cloud.y[index]!, cloud.z[index]!], radius: 2 }))

export const plot = new Plot3D().add(
  points,
  // A click shows what is near a point
  new ClickSelect({ onSelect: part => points.setOptions({ selected: part && findNear(part.index) }) }),
  ...createOrbitInteractions(),
)
```

### A box to drag

`SelectionBox3DMark` is a box whose handles move its sides, and whose faces slide it along themselves. `onChange` gives its `{ x, y, z }`
at every move, for a `selectedBox`; `onChangeEnd` once it is let go, for slower work; `shape` is what `findInside` takes. As it
brings an interaction, add the default ones after it, and a drag beside the box still turns the plot.

```ts
import { toPointSeries } from '@plotkit/core'
import { Axes3DMark, Chart3D, Scatter3DMark, SelectionBox3DMark } from '@plotkit/three'

declare const cloud: { x: Float32Array; y: Float32Array; z: Float32Array }
declare const showCount: (count: number) => void
const points = new Scatter3DMark({ data: cloud })
const box: SelectionBox3DMark = new SelectionBox3DMark({
  x: [0, 5],
  y: [0, 5],
  z: [0, 5],
  onChange: selectedBox => points.setOptions({ selectedBox }),
  onChangeEnd: () => showCount(toPointSeries(cloud).findInside(box.shape).length),
})
export const chart = new Chart3D({ container: document.querySelector<HTMLElement>('#chart')! })

chart.add(new Axes3DMark(), points, box, ...chart.plot.createInteractions())
```

A lasso takes what shows inside it, at any depth. For a box, a sphere or a shape of your own, ask the series (see `views-and-data`).

### Live data

Append to a `PointSeries` with a `capacity`, or append rows to the `GridData`. Only what is new goes to the GPU:

```ts
import { GridData, PointSeries } from '@plotkit/core'

declare const spectrum: Float32Array
// The oldest points leave as new ones come
export const trail = new PointSeries({ capacity: 100_000 })
export const levels = new GridData({ columns: 256, rows: 200 })

trail.append(1, 2, 3)
levels.appendRow(spectrum)
```

### A mark of your own

`CompositeMark` works in 3D when its parts do. For your own shader, extend `Mark3D` and write `draw(frame)`: `frame.space.project` gives pixels
from fractions of the box, and `@plotkit/three/nodes` has `PlotMesh3D`, `applyFrame3D`, `placeInBox`, `projectBox`, `isInBox` and
`toClipSpace`. Set a `vertexNode`, not a `positionNode`. `findHit` makes it answer the pointer.

## Common mistakes

- **`LineMark` in a `Plot3D`.** A flat mark throws, and says so: use the one made for space.
- **Opacity on a large scatter.** Points then no longer hide each other and paint in the order of the data. Keep it at 1.
- **A new `GridData` at each change.** It is a new texture. Call `setValues` on the same one.
- **Values with a time or logarithmic x or y under a surface.** Its columns are evenly spaced on a linear axis. Its z may be logarithmic.

## Completion

- [ ] The container has a height, and the canvas a `label`
- [ ] Axes have titles with their units
- [ ] `chart.dispose()` runs when the chart goes away
