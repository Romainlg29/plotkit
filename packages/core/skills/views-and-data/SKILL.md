---
name: views-and-data
description: >
  Use when giving data to a plotkit chart or controlling what part of it shows: large arrays, evenly spaced samples, a live
  stream at thousands of samples a second, gaps, heatmap grids and rows that scroll, linear, logarithmic and time axes,
  a logarithmic axis through zero, time zones, axes that skip weekends, nights and holidays, categories, rows from an API, stacks, histograms and box summaries, zoom limits, charts that pan and zoom together, a
  shared cursor, finding the points inside a box, circle, polygon or sphere, fitting trends and regressions, vector fields, volumes, or colour ramps.
metadata:
  purpose: 'Documents @plotkit/core: SampleSeries, GridData, the data helpers, AxisView, scales, Cursor and colour ramps.'
  type: core
  library: '@plotkit/core'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/core/src/trend.ts'
  - 'Romainlg29/plotkit:packages/core/src/vectorField.ts'
  - 'Romainlg29/plotkit:packages/core/src/VolumeData.ts'
  - 'Romainlg29/plotkit:packages/core/src/tree.ts'
  - 'Romainlg29/plotkit:packages/core/src/maps.ts'
  - 'Romainlg29/plotkit:packages/core/src/SampleSeries.ts'
  - 'Romainlg29/plotkit:packages/core/src/toSampleSeries.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/ScatterMark.ts'
  - 'Romainlg29/plotkit:packages/core/src/columns.ts'
  - 'Romainlg29/plotkit:packages/core/src/summaries.ts'
  - 'Romainlg29/plotkit:packages/core/src/PointSeries.ts'
  - 'Romainlg29/plotkit:packages/core/src/shapes.ts'
  - 'Romainlg29/plotkit:packages/core/src/GridData.ts'
  - 'Romainlg29/plotkit:packages/core/src/AxisView.ts'
  - 'Romainlg29/plotkit:packages/core/src/Cursor.ts'
  - 'Romainlg29/plotkit:packages/core/src/scale.ts'
  - 'Romainlg29/plotkit:packages/core/src/businessTime.ts'
  - 'Romainlg29/plotkit:packages/core/src/colorRamp.ts'
---

# Views and data

`@plotkit/core` has no renderer. What it makes is passed to `@plotkit/three` marks or `@plotkit/react` components.

## Data

A mark's `data` takes numbers (x is then 0, 1, 2…), `[x, y]` pairs, `{ x, y }` arrays, or a `SampleSeries`. Pass typed arrays for
anything large: they are read in place, without a copy. A NaN y leaves a gap.

```ts
import { SampleSeries } from '@plotkit/core'

declare const values: Float32Array
// Evenly spaced samples need no x array
export const recording = new SampleSeries({ y: values, start: 0, step: 1 / 48_000 })
```

In a 3D plot, points are `[x, y, z]` triples, `{ x, y, z }` arrays or a `PointSeries`, which has the same `capacity`, `append`,
`appendMany` and `touch`.

Arrays are compared by identity. After changing one in place, call `series.touch()`, or pass a new array.

### From rows, and into chart shapes

| Function | Gives |
| --- | --- |
| `pickColumns(rows, { x: 'day', y: 'load' })` | The `data` of a mark from objects; dates become milliseconds |
| `splitBy(rows, 'city')`, `splitBy({ x, y }, names)` | `{ name, data, indices }` for each group: a mark or a chart for each |
| `stackLayers([first, second])` | `{ data, base }` for each layer of stacked bars or areas |
| `createHistogram(values, { bins: 40 })` | The `data` of a bar mark, and `binWidth` for its `barWidth` |
| `new DensityGrid()` | How many samples are in each cell around a view; a density mark uses it by itself |
| `estimateDensity(values)` | A smooth curve of how often values come; a violin mark calls it by itself |
| `accumulate(changes, totals)` | Where the bars of a waterfall start and end |
| `layoutTreemap`, `layoutSpans`, `layoutTree` | A tree as tiles, rings or an org chart, one entry per node of `listNodes(root)` |
| `layoutFlows`, `layoutNetwork` | Nodes and links as a Sankey, or with linked nodes close together |
| `projectRegions(geojson)`, `projectLocation` | GeoJSON as shapes on a flat map, and a point on the same map |
| `createColorScale({ domain, ramp })` | A function from a value to a CSS colour, for `fills` |
| `summarizeBox(values)` | Quartiles, whiskers and outliers; a box plot mark calls it by itself |
| `createSlices(values)` | Where each slice of a pie starts and ends, for its label |

### A third number per sample

`values` holds one more number for each sample, for a scatter to colour (`ramp`) or filter (`filterRange`) by:
`new SampleSeries({ x, y, values })`, or `{ x, y, values }` as the `data` of a mark. A stream takes it as it comes:
`append(x, y, value)` and `appendMany(x, y, values)`.

### Live data

Give a `capacity` and append: the oldest samples make room for the newest, and every mark that draws the series updates in the
next frame. Append as often as you like; do not put samples in React state. To compute samples at each frame, use `useAnimationFrame`
of `@plotkit/react`, or `canvas.onFrame` of `@plotkit/three`.

```ts
import { AxisView, SampleSeries } from '@plotkit/core'

const SECONDS_SHOWN = 10
export const signal = new SampleSeries({ capacity: 200_000 })
export const time = new AxisView({ domain: [0, SECONDS_SHOWN], clamp: false })

declare const socket: WebSocket
socket.addEventListener('message', ({ data }) => {
  const { seconds, value } = JSON.parse(data as string) as { seconds: number; value: number }

  signal.append(seconds, value)
  // Follow the newest sample
  time.setRange(seconds - SECONDS_SHOWN, seconds)
})
```

When samples come in packets, pass each one to `appendMany(x, y)`: it takes typed arrays and is several times faster than
one `append` per sample. That and these make a million samples kept, with tens of thousands more each frame, about half a
millisecond of the CPU per frame:

- A line or an area draws a few points per pixel, however many samples it keeps.
- A scatter draws every sample, and sends the GPU only those appended. The GPU then sets the limit: past a few hundred
  thousand, use a `radius` of 1 or less, a line or a density mark. `sizes` and `fills` are sent whole on every append, so leave them out: to
  colour a stream, append `values` and give the scatter a `ramp` with a `valueRange`.
- For a whole array replaced each frame, write to it in place and call `touch()`: about 7 ms for a million samples.

Keep x ascending. A series that goes back in x still draws, but every sample of it, whatever the zoom.

### Grids

`GridData` holds rows of values for a heatmap. `appendRow` scrolls them and sends only that row to the GPU.

```ts
import { GridData } from '@plotkit/core'

export const sweeps = new GridData({ columns: 512, rows: 200 })
declare const spectrum: Float32Array
sweeps.appendRow(spectrum)
```

### Trends, fields and volumes

`fitTrend(samples, { method: 'polynomial', degree: 2 })` gives a formula, its R², `predict(x)` and `predictRange(x)`, or null with too few samples. `sampleVectorField` and
`createVolumeData` turn functions into arrows and into a `VolumeData`:

```ts
import { createVolumeData, fitTrend, sampleVectorField } from '@plotkit/core'

export const trend = fitTrend({ x: [1, 2, 3, 4], y: [2.1, 3.9, 6.2, 7.8] })
export const whirl = sampleVectorField((x, y) => [-y, x], { xRange: [-1, 1], yRange: [-1, 1], columns: 20, rows: 20 })
const area = { xRange: [-2, 2], yRange: [-2, 2], zRange: [-2, 2] } as const
export const cloud = createVolumeData((x, y, z) => Math.exp(-x * x - y * y - z * z), { ...area, columns: 64, rows: 64, layers: 64 })
```

`traceStreamlines` and `traceIsosurface` give the lines and triangles the marks draw, for an export or marks of your own.

## Views

An `AxisView` is the part of an axis on screen. Give the same one to several plots and they move together.

```ts
import { AxisView, createCategoryScale, createTimeScale, logarithmicScale } from '@plotkit/core'

export const day = new AxisView({ domain: [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)], scale: createTimeScale('utc') })
export const power = new AxisView({ domain: [1, 1e6], scale: logarithmicScale, maximumZoom: 1000 })

// Names in a row: the first is the value 0, the next 1
export const names = new AxisView({ scale: createCategoryScale(['Mon', 'Tue', 'Wed']) })

day.setRange(Date.UTC(2026, 0, 1, 8), Date.UTC(2026, 0, 1, 12))
day.reset()
```

- `domain` is all of the data, and what `reset()` shows. Without one, it is what the marks of every plot that uses the view
  draw, and follows them. `setDomain` keeps the reader's zoom.
- `clamp: true` (the default) keeps the view inside the domain. Set it to false to follow live data.
- `[360, 0]` as a domain draws the axis the other way round.
- `transition: true` makes it glide to a new domain, to `setRange` and back on `reset`: see `animate-charts` in the other packages. A
  drag and the wheel stay with the hand.
- `subscribe` and `getVersion` fit `useSyncExternalStore`.

`view.describe(value)` writes a value for a tooltip or a screen reader: a date in full, a name, or a number without the digits too small to
see.

### Points in a box, a circle or any shape

`findInside(shape)` of a `SampleSeries` or a `PointSeries` gives the numbers of its points inside, in the values of the data. It needs
no chart, and what it gives is what `selected` of a mark takes. `toSampleSeries` and `toPointSeries` make a series from any `data`.

| Shape | In space |
| --- | --- |
| `new BoxShape({ x: [0, 5], y: [2, 3] })` | A box with a `z`; an axis left out is a slice through it |
| `new CircleShape({ center: [0, 0], radius: 5 })` | An upright cylinder, `z` its heights |
| `new PolygonShape({ corners: [[0, 0], [4, 0], [2, 3]] })` | An upright prism, `z` its heights |
| `new SphereShape({ center: [0, 0, 0], radius: 5 })` | A sphere |

```ts
import { type PointShape, SphereShape, toPointSeries } from '@plotkit/core'

declare const cloud: { x: Float32Array; y: Float32Array; z: Float32Array }
const series = toPointSeries(cloud)

// Axes in other units take a radius each
export const near = series.findInside(new SphereShape({ center: [10, 2, 300], radius: [5, 5, 100] }))

// A shape of your own: what it reaches, and whether a point is in it
const cone: PointShape = {
  bounds: { x: [-1, 1], y: [-1, 1], z: [0, 1] },
  contains: (x, y, z) => x * x + y * y <= z * z,
}
export const inCone = series.findInside(cone)
```

A query looks at every point: a few milliseconds for a million. For many small ones over points that stay, call `series.buildIndex()`
once (about 0.1 s for a million): each then takes far less. Charts make this index by themselves when they are pointed at.

### Scales

| Scale | For |
| --- | --- |
| `linearScale` | The default |
| `logarithmicScale` | Values above zero that ratios compare |
| `createSymmetricLogarithmicScale(threshold)` | The same through zero and below it: gains and losses, counts that reach none |
| `createTimeScale(timeZone)` | Dates, on the reader's clock (`'local'`), `'utc'` or a place's: `'Europe/Paris'` |
| `createBusinessTimeScale({ timeZone, days, hours, holidays })` | Dates without weekends, nights or holidays |
| `createCategoryScale(names)` | Names in a row |

```ts
import { AxisView, createBusinessTimeScale, createSymmetricLogarithmicScale } from '@plotkit/core'

// Daily prices: Friday, then Monday. Dates without a time are midnight in UTC
export const days = new AxisView({ scale: createBusinessTimeScale({ timeZone: 'utc', holidays: ['2026-12-25'] }) })

// Prices by the minute, while the exchange is open
export const session = new AxisView({ scale: createBusinessTimeScale({ timeZone: 'America/New_York', hours: [9.5, 16] }) })

// Even from -10 to 10, logarithmic past them
export const change = new AxisView({ scale: createSymmetricLogarithmicScale(10) })
```

Make a scale once, outside a component: another one makes another view, and loses the reader's zoom. A sample at a time that is left
out stands where the next open day starts, so `hours` is for data taken within them, not for daily rows at midnight.

A `Cursor` is the value a reader points at. Plots that share one show it together.

## Common mistakes

- **Making a new series or array on every update.** The chart then reads all of it again. Keep one `SampleSeries` and append.
- **Reducing the data first.** Do not average or skip samples before drawing: a line already draws the extremes of each pixel,
  and averaging hides spikes.
- **A logarithmic domain that starts at 0.** Zero has no place on it: start at the smallest value to show, or use
  `createSymmetricLogarithmicScale`.
- **Synchronising two views with listeners.** Share one view.
