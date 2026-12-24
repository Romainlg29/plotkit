---
name: scientific-charts
description: >
  Use when drawing scientific charts with three.js and plotkit, without a framework: trend lines and regressions with confidence bands,
  vector fields and arrows, streamlines of a flow or wind, isosurfaces, volumes from scans or simulations, or arrows in 3D space.
metadata:
  purpose: 'Documents the scientific marks of @plotkit/three: TrendMark, VectorMark, StreamlineMark, Vector3DMark, IsosurfaceMark and VolumeMark.'
  type: framework
  framework: 'three'
  library: '@plotkit/three'
  library_version: '0.1.0-beta.2'
sources:
  - 'Romainlg29/plotkit:packages/three/src/marks/TrendMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/VectorMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/StreamlineMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/arrowOptions.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/Vector3DMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/IsosurfaceMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/VolumeMark.ts'
  - 'Romainlg29/plotkit:packages/core/src/trend.ts'
  - 'Romainlg29/plotkit:packages/core/src/vectorField.ts'
  - 'Romainlg29/plotkit:packages/core/src/VolumeData.ts'
requires:
  - '@plotkit/three#draw-charts'
---

# Draw scientific charts with three.js

These are marks like any other: add them to a `Chart` or a `Chart3D`, beside axes, scatters and tooltips.

## Setup

```ts
import { AxesMark, Chart, ScatterMark, TrendMark } from '@plotkit/three'

declare const samples: { x: Float64Array; y: Float64Array }
const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')!, label: 'Response to a dose' })
const trend = new TrendMark({ data: samples, stroke: '#f47230', confidence: 0.95 })

chart.add(new AxesMark({ x: 'Dose (mg)', y: 'Response' }), new ScatterMark({ data: samples, fill: '#257de0' }), trend)
console.log(trend.trend?.coefficients, trend.trend?.rSquared, trend.trend?.predict(12))
```

| Mark | In | Draws |
| --- | --- | --- |
| `TrendMark` | `Plot` | A line, curve or local trend through samples, with `confidence` a shade |
| `VectorMark` | `Plot` | An arrow per point |
| `StreamlineMark` | `Plot` | Lines that follow a field |
| `Vector3DMark` | `Plot3D` | A lit arrow per point of space |
| `IsosurfaceMark` | `Plot3D` | Surfaces where a volume has given values |
| `VolumeMark` | `Plot3D` | A volume as a fog, or its highest values |

## Core patterns

### Trends

`method` is `'linear'` (the default), `'polynomial'` with a `degree`, `'exponential'`, `'logarithmic'`, `'power'`, or `'local'` with a `span`:
a smooth line through what is near each place. `xRange` draws it past the samples. It follows a `SampleSeries` that streams. `fitTrend` of
`@plotkit/core` gives the same numbers without a chart.

### Arrows

```ts
import { sampleVectorField, viridis } from '@plotkit/core'
import { Plot, VectorMark } from '@plotkit/three'

const wind = sampleVectorField((x, y) => [-y, x], { xRange: [-3, 3], yRange: [-2, 2], columns: 24, rows: 16 })

export const plot = new Plot({ aspect: 1 }).add(new VectorMark({ data: wind, ramp: viridis, pivot: 'middle' }))
```

Measured points work as `{ x, y, alongX, alongY }`. The longest arrow is `length` pixels long, and stands for `fullMagnitude`. `lengths: 'equal'`
leaves the strength to the `ramp`. An arrow points the way the axes make its vector go, whatever their scales. `Vector3DMark` takes the same
options, with `z` and `alongZ` in its data (`sampleVectorField3D`).

### A flow that moves

Lines are traced when the field or the area changes. `dashOffset` moves dashes along them for nothing:

```ts
import { AxesMark, Chart, StreamlineMark } from '@plotkit/three'

const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')!, label: 'A river' })
const flow = new StreamlineMark({ field: (x, y) => [1, Math.sin(x + y)], xRange: [0, 9], yRange: [0, 5], dash: [14, 6], arrows: false })
const change = { dashOffset: 0 }

chart.add(new AxesMark(), flow)
chart.canvas.onFrame(seconds => {
  change.dashOffset = -40 * seconds
  flow.setOptions(change)
})
```

A field may also be two `GridData`, `{ alongX, alongY }`, as a simulation gives them. `traceStreamlines` of `@plotkit/core` gives the points.

### Volumes and the surfaces inside them

A `VolumeData` holds `columns` (x), `rows` (y) and `layers` (z) of values. Say where it lies with `xRange`, `yRange` and `zRange`:

```ts
import { inferno, VolumeData } from '@plotkit/core'
import { Axes3DMark, Chart3D, IsosurfaceMark, VolumeMark } from '@plotkit/three'

declare const values: Float32Array
declare const slider: HTMLInputElement
const area = { xRange: [0, 180], yRange: [0, 180], zRange: [0, 120] } as const
const data = new VolumeData({ columns: 180, rows: 180, layers: 120, values })
const bone = new IsosurfaceMark({ data, ...area, levels: [300], fill: '#e8dcc8' })
const chart = new Chart3D({ container: document.querySelector<HTMLElement>('#chart')!, label: 'A scan', proportions: [1, 1, 0.67] })

chart.add(new Axes3DMark({ x: 'mm' }), bone, new VolumeMark({ data, ...area, ramp: inferno, opacities: [0, 0, 0.3, 1] }))
slider.addEventListener('input', () => bone.setOptions({ levels: [slider.valueAsNumber] }))
```

- See-through surfaces take an `opacity`, per level if you like: `levels: [0.2, 0.6], opacity: [0.3, 1]`, from the outside in.
- `values` colours a surface by another volume: the pressure on a surface of equal speed.
- `opacities` is how much each value hides, at even steps from the lowest to the highest. `density` is how thick the fog is.
- `mode: 'maximum'` shows the highest value on each line of sight, as for vessels in a scan.
- `data.setValues(next)` replaces the values. `data.slice('z', 40)` is a cut, for a `SurfaceMark` with `flatAt` or a `HeatmapMark`.
- `traceIsosurface` of `@plotkit/core` gives the triangles, for an export or a mesh of your own.

## Common mistakes

- **Points inside a `VolumeMark`.** They look as if they were behind it. Use an `IsosurfaceMark` when things must hide each other.
- **A volume over the whole page on a phone.** Its cost is that of the pixels it covers: lower `steps`, or make it smaller.
- **Logarithmic axes under a volume.** Its places are evenly spaced: use linear ones.
- **`VectorMark` in a `Plot3D`.** A flat mark throws, and says so: use `Vector3DMark`.

## Completion

- [ ] Axes have titles with their units, and a `ColorBarMark` or the text says what colours stand for
- [ ] `chart.dispose()` runs when the chart goes away
