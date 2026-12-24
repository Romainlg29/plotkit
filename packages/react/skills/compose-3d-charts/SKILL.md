---
name: compose-3d-charts
description: >
  Use when building 3D charts in a React app with plotkit: surfaces, height maps, 3D scatters and point clouds, paths and
  trajectories, 3D bars, live waterfalls, turning with the mouse or keys, tooltips on 3D points, or 3D charts that turn together.
metadata:
  purpose: 'Documents the 3D part of @plotkit/react: Chart3D, Plot3D, its marks and interactions, useOrbitView and useHit.'
  type: framework
  framework: 'react'
  library: '@plotkit/react'
  library_version: '0.1.0-beta.2'
sources:
  - 'Romainlg29/plotkit:packages/react/src/Plot3D.tsx'
  - 'Romainlg29/plotkit:packages/react/src/marks3D.ts'
  - 'Romainlg29/plotkit:packages/react/src/interactions.ts'
  - 'Romainlg29/plotkit:packages/react/src/hooks.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/SurfaceMark.ts'
  - 'Romainlg29/plotkit:packages/core/src/OrbitView.ts'
requires:
  - '@plotkit/react#compose-charts'
---

# Compose 3D charts in React

`<Chart3D>` is a `<Chart>` with a third axis: x and y along the floor, z up. Views, data, interactions and canvases are the same.

## Setup

```tsx
import { type GridData, viridis } from '@plotkit/core'
import { Axes3D, Chart3D, Crosshair3D, Surface } from '@plotkit/react'

export const Terrain = ({ heights }: { heights: GridData }) => (
  // It fills its parent: give it, or the parent, a height
  <Chart3D label="Terrain" style={{ height: 400 }}>
    <Axes3D x="East (km)" y="North (km)" z={{ title: 'Height', format: value => `${value} m` }} />
    <Surface data={heights} xRange={[0, 20]} yRange={[0, 10]} ramp={viridis} lines="cells" />
    <Crosshair3D />
  </Chart3D>
)
```

The axes fit what the marks draw, or take `x`, `y` and `z` as a flat chart does. `proportions={[1, 1, 0.6]}` is the shape of the box, and
`perspective` how much larger near things look, from 0 to 0.9.

## Marks

| Component | Draws |
| --- | --- |
| `<Surface>` | A grid of heights: `ramp` or `fill`, `lines` (`'cells'` or `'heights'`), `shading`, `opacity`; `flatAt` lays it flat as a map |
| `<Scatter3D>` | A ball at each point, or a `symbol`, with `sizes` and `fills` per point, or a `ramp` by height or by `values` |
| `<Line3D>` | A line through points, `width` in pixels |
| `<Bars3D>` | A bar per point, or per cell of a `GridData`; `barWidth` may be `[x, y]` |
| `<Labels3D>` | Texts at points, facing the reader |
| `<Vectors3D>`, `<Isosurfaces>`, `<Volume>` | Fields and volumes: see `compose-scientific-charts` |
| `<Axes3D>` | Lines on the walls behind, values and titles, which change sides as the plot turns. Add it first |
| `<Crosshair3D>` | Lines from what the pointer is on to the walls |

A surface takes a `GridData`: `columns` along x, `rows` along y. Give it `xRange` and `yRange`, the values of its first and last
column and row. The others take `{ x, y, z }` arrays, `[x, y, z]` triples or a `PointSeries`. A NaN leaves its point out, breaks a
line, or makes a hole.

## Core patterns

### Turn, zoom and move

Dragging turns the plot, the right button or Shift moves it, the wheel and two fingers zoom, a double click resets. Adding an
interaction replaces these, as in a flat chart, and the same components work. `<DragOrbit>` and `<KeyOrbit>` are for 3D:

```tsx
import { Axes3D, Chart3D, DefaultInteractions, DragOrbit, KeyOrbit, KeyReset, KeyZoom, Scatter3D, WheelZoom } from '@plotkit/react'

type Points = readonly (readonly [number, number, number])[]

export const OwnKeys = ({ points, zoomKey }: { points: Points; zoomKey: string }) => (
  <Chart3D style={{ height: 400 }}>
    <Axes3D />
    <Scatter3D data={points} />
    <DragOrbit />
    <WheelZoom keys={zoomKey} />
    <KeyOrbit left="a" right="d" up="w" down="s" />
    <KeyZoom zoomIn="i" zoomOut="o" />
    <KeyReset press="Escape" />
  </Chart3D>
)

export const InAPage = ({ points }: { points: Points }) => (
  <Chart3D style={{ height: 400 }}>
    <Scatter3D data={points} />
    {/* The default ones, with a plain wheel left to the page, and the arrows */}
    <DefaultInteractions wheelKeys="Mod" />
    <KeyOrbit />
  </Chart3D>
)
```

With `axes="x"` or `"y"`, zooming and panning move the data in the box, along that axis.

### Turned together, or by a button

```tsx
import { Axes3D, Plot3D, PlotCanvas, Scatter3D, useOrbitView } from '@plotkit/react'

type Cloud = { x: Float32Array; y: Float32Array; z: Float32Array }

export const Compare = ({ before, after }: { before: Cloud; after: Cloud }) => {
  // Where it starts. Sharing it is all the synchronisation there is
  const orbit = useOrbitView({ azimuthDegrees: 45, minimumElevationDegrees: 0 })

  return (
    <>
      <button onClick={() => orbit.turnTo(0, 90)}>From above</button>
      <PlotCanvas style={{ height: 400 }}>
        <Plot3D orbit={orbit} region={{ width: 0.5 }}><Axes3D x="Before" /><Scatter3D data={before} /></Plot3D>
        <Plot3D orbit={orbit} region={{ left: 0.5 }}><Axes3D x="After" /><Scatter3D data={after} /></Plot3D>
      </PlotCanvas>
    </>
  )
}
```

A flat `<Plot>` on the same canvas can share an `x` or `y` made with `useAxisView`, and a cursor.

### Tooltips

`useHit()` gives the `index` of what the pointer is on, and its `mark` when there are several. `useCursorValue()` gives `x`, `y` and `z`:

```tsx
import { Chart3D, Crosshair3D, Scatter3D, Tooltip, useHit } from '@plotkit/react'

const cities = [{ name: 'Brest', at: [0, 1, 4] as const }, { name: 'Lyon', at: [3, 0, 9] as const }]
const points = cities.map(city => city.at)

// Its own component: only this one renders as the pointer moves
const Name = () => <strong>{cities[useHit()?.index ?? 0]?.name}</strong>

export const Cities = () => (
  <Chart3D style={{ height: 400 }} onClick={({ hit }) => console.log(hit?.index)}>
    <Scatter3D data={points} radius={8} />
    <Crosshair3D />
    <Tooltip className="tooltip"><Name /></Tooltip>
  </Chart3D>
)
```

`<Anchor x={3} y={0} z={9}>` keeps HTML at a point of space.

### Let some points stand out

`<Scatter3D>` fades all points but some: `selected`, their numbers, or `selectedBox`, a part of space. `filterRange` leaves out those whose
height, or number in `values`, is not in between. Moving `selectedBox` or `filterRange` costs nothing, whatever the size of the data.

```tsx
import { SphereShape, toPointSeries } from '@plotkit/core'
import { Chart3D, ClickSelect, DragOrbit, Scatter3D, WheelZoom } from '@plotkit/react'
import { useState } from 'react'

type Cloud = { x: Float32Array; y: Float32Array; z: Float32Array }

export const Neighbours = ({ cloud }: { cloud: Cloud }) => {
  const [near, setNear] = useState<readonly number[] | null>(null)
  const select = (index: number) =>
    setNear(toPointSeries(cloud).findInside(new SphereShape({ center: [cloud.x[index]!, cloud.y[index]!, cloud.z[index]!], radius: 2 })))

  return (
    <Chart3D style={{ height: 400 }}>
      <Scatter3D data={cloud} selected={near} />
      <ClickSelect onSelect={part => (part === null ? setNear(null) : select(part.index))} />
      <DragOrbit />
      <WheelZoom />
    </Chart3D>
  )
}
```

`<SelectionBox3D>` is a box to drag and resize. Where it starts is its `x`, `y` and `z`, and it then moves by itself:

```tsx
import { Chart3D, DefaultInteractions, Scatter3D, SelectionBox3D } from '@plotkit/react'
import type { SelectionBox } from '@plotkit/three'
import { useState } from 'react'

const START: SelectionBox = { x: [0, 5], y: [0, 5], z: [0, 5] }

export const Picker = ({ cloud }: { cloud: { x: Float32Array; y: Float32Array; z: Float32Array } }) => {
  const [box, setBox] = useState(START)

  return (
    <Chart3D style={{ height: 400 }}>
      <Scatter3D data={cloud} selectedBox={box} />
      <SelectionBox3D {...START} onChange={setBox} />
      <DefaultInteractions />
    </Chart3D>
  )
}
```

For the points themselves: `toPointSeries(cloud).findInside(new BoxShape(box))`. `<LassoSelect>` takes what shows inside it, at any depth. For a box, a sphere or a shape of your own, ask the series with `findInside`.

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

Make it once with `useInstance(() => new PointSeries({ capacity: 100_000 }), [])`, append in an effect, and pass it as `data`. Nothing renders.
To compute points at each frame, append in `useAnimationFrame`; for rows at a steady pace, give it `{ fps: 30 }` (see `compose-charts`).

## Common mistakes

- **`<Line>` in a `<Chart3D>`.** A flat mark throws, and says so: use the one made for space.
- **Opacity on a large scatter.** Points then no longer hide each other and paint in the order of the data. Keep it at 1.
- **A new `GridData` at each change.** It is a new texture. Call `setValues` on the same one.
- **Values with a time or logarithmic x or y under a surface.** Its columns are evenly spaced on a linear axis. Its z may be logarithmic.
- **Points made in the render.** Another array is read again in full: keep it outside, or memoize it.

## Completion

- [ ] The chart or its parent has a height, and the chart a `label`
- [ ] Axes have titles with their units
