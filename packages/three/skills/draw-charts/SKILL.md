---
name: draw-charts
description: >
  Use when drawing charts with three.js and no framework, on WebGPU or WebGL2: line, area, scatter, bar, stacked, pie,
  candlestick, box plot, violin, waterfall, histogram, heatmap, contour, polar, gauge, treemap, sunburst, Sankey, network,
  org chart, funnel or map charts, zoom and pan bound to keys, several plots on one
  canvas, crosshairs, tooltips and HTML at a value, dragging a handle, an overview slider (range selector, minimap, brush), saving a chart as an image, keyboard and screen reader access, a chart inside a 3D scene, or a page with many fast charts.
metadata:
  purpose: 'Documents @plotkit/three: Chart, Plot, PlotCanvas, the marks, interactions, pointer events and drawing in a scene.'
  type: framework
  framework: 'three'
  library: '@plotkit/three'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/three/src/Chart.ts'
  - 'Romainlg29/plotkit:packages/three/src/Plot.ts'
  - 'Romainlg29/plotkit:packages/three/src/PlotCanvas.ts'
  - 'Romainlg29/plotkit:packages/three/src/rendering/FrameLoop.ts'
  - 'Romainlg29/plotkit:packages/three/src/PlotEvents.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/Mark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/BarMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/TreemapMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/SankeyMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/ShapeMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/RangeSliderMark.ts'
  - 'Romainlg29/plotkit:packages/core/src/interactions/range.ts'
  - 'Romainlg29/plotkit:packages/three/src/overlays/Tooltip.ts'
  - 'Romainlg29/plotkit:packages/three/src/overlays/Anchor.ts'
  - 'Romainlg29/plotkit:packages/core/src/interactions/defaults.ts'
  - 'Romainlg29/plotkit:packages/core/src/interactions/read.ts'
  - 'Romainlg29/plotkit:packages/three/src/PlotReader.ts'
  - 'Romainlg29/plotkit:apps/playground/src/scenes/charts.ts'
requires:
  - '@plotkit/core#views-and-data'
---

# Draw charts with three.js

A chart is marks in a plot. For data and axes, read `@plotkit/core#views-and-data`; for surfaces and points in space,
`draw-3d-charts`.

## Setup

```ts
import { AxesMark, Chart, CrosshairMark, LineMark } from '@plotkit/three'

declare const values: Float32Array
// The container needs a height of its own
export const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')!, label: 'Load' })

chart.add(
  new AxesMark({ x: 'Time (s)', y: { title: 'Load', format: value => `${value}%` } }),
  new LineMark({ data: values, stroke: 'var(--accent, #257de0)', width: 2 }),
  new CrosshairMark({ lines: 'x' }),
)
```

The axes fit what the marks draw. Give `x` or `y` to set one: `y: [0, 100]`, names in a row (`x: ['Mon', 'Tue']`), the options
of a view (`{ domain, scale }`) or an `AxisView`. The chart follows its container's size, `color` and `font-family`, and draws
when something changes. Never write a render loop for it. Call `chart.dispose()` when it goes away.

`Chart` is a `PlotCanvas` (`chart.canvas`) with one `Plot` (`chart.plot`). Make them yourself for several plots on one canvas.

## Marks

| Mark | Draws |
| --- | --- |
| `LineMark` | A line; `curve: 'smooth'` or `'step'`, `closed` for an outline, `dash: [6, 4]` |
| `AreaMark` | From samples to `base`; a list as `base` makes a band; `baseOpacity: 0` fades it |
| `TrendMark`, `VectorMark`, `StreamlineMark` | Trends and fields: see `scientific-charts` |
| `ScatterMark` | A `symbol` per sample, with `sizes` and `fills` per sample; `findAt` tells which is under the pointer |
| `BarMark` | A bar per sample; see [Bars](#bars) |
| `PieMark` | Parts of a whole, in a polar plot |
| `HeatmapMark`, `ContourMark` | A `GridData` as colours, and lines of equal value |
| `CandlestickMark`, `BoxPlotMark`, `ErrorBarMark` | Prices, spreads of raw values, margins of error |
| `ViolinMark`, `WaterfallMark` | How raw values spread, as shapes; what makes a total change |
| `TreemapMark`, `SunburstMark`, `TreeMark` | A tree as tiles, as rings (rows without a projection), as an org chart |
| `SankeyMark`, `NetworkMark` | Nodes and links: flows as thick as their values, or linked things close together |
| `FunnelMark`, `GaugeMark` | What is left after each stage; how far along one value or several are |
| `ShapeMark` | Many filled shapes with holes in one draw, as the countries of a map |
| `SegmentMark` | Separate lines, each from a point to another |
| `BandMark`, `RuleMark` | A shaded range, a line at one value |
| `RangeSliderMark` | Handles over a small chart of all the data, which move the view of another |
| `PolygonMark` | A filled shape |
| `LabelMark` | Texts at values |
| `AxesMark` | A grid, an axis at the bottom and one on the left. Add it first |
| `GridMark`, `AxisMark`, `PolarAxisMark`, `CrosshairMark` | The same one by one, and the others that frame the data |

Marks paint in the order they are added; `layer` overrides it. Change one with `mark.setOptions({ stroke: 'tomato' })`, take it away
with `chart.remove(mark)` then `mark.dispose()`.

## Core patterns

### Zoom, pan and keys

Without any interaction, dragging pans, the wheel and two fingers zoom, and a double click resets; over an axis, only that axis
moves. Adding interactions replaces these. Each is an object from `@plotkit/core`:

```ts
import { createDefaultInteractions, DragSelect, DragZoom, KeyPan, KeyReset, KeyZoom, WheelZoom } from '@plotkit/core'
import type { Chart } from '@plotkit/three'

declare const chart: Chart
chart.add(
  // Held while the wheel turns or the pointer drags
  new WheelZoom({ axes: 'x', keys: ['Shift', 'z'] }),
  new DragZoom({ keys: 'Control+Shift' }),
  new DragSelect({ axes: 'x', button: 'right', onSelect: ({ x }) => console.log(x) }),
  // Pressed, with the pointer over the chart or the focus on it
  new KeyZoom({ zoomIn: 'i', zoomOut: 'o' }),
  new KeyPan({ left: 'a', right: 'd' }),
  new KeyReset({ press: 'r' }),
)

declare const other: Chart
// The default ones, with a plain wheel left to the page
other.add(...createDefaultInteractions({ axes: 'x', wheelKeys: 'Mod' }), new KeyZoom())
```

Keys are names of `KeyboardEvent.key`, `'Space'`, or `'Mod'` for Control or Command. An interaction whose keys are held goes before
one that needs none. `interactive: false` turns everything off. For a button on the page, call `plot.zoomBy(2)` and
`plot.resetView()`. For another gesture, extend `Interaction`.

### Read values with the keyboard and a screen reader

```ts
import { createDefaultInteractions, KeyRead } from '@plotkit/core'
import { AxesMark, Chart, CrosshairMark, LineMark } from '@plotkit/three'

declare const [shop, blog]: [Float32Array, Float32Array]
const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')!, label: 'Visits per day' })

chart.add(
  new AxesMark({ x: 'Day', y: 'Visits' }),
  new LineMark({ data: shop, name: 'Shop' }),
  new LineMark({ data: blog, name: 'Blog' }),
  new CrosshairMark(),
  ...createDefaultInteractions(),
  new KeyRead(),
)
```

It is off until you add it, as it makes the chart a stop for Tab. With the focus, the left and right arrows go from value to value, Page Up
and Page Down a tenth of the view, Home and End to the ends, up and down to another series or plot, and Escape stops. The view follows,
the plot's cursor shows each value, and a screen reader says `Shop. 12: 340`. Values are written as the `format` of their axis does, dates
in full.

- Give each mark a `name`; without one the title of its y axis is said. A `PieMark` and a `GaugeMark` take `names`.
- In another language, pass the `hint` that follows the chart's label, and `format: ({ series, place, value }) => …` for the rest.
- `KeyPan` uses the arrows too, and the one added first gets a key: give it others, such as `right: 'Shift+ArrowRight'`.
- Bars and areas of `stackLayers` say their own value, not where the stack ends. For a `base` of your own, pass `values`.
- Axes, rules, labels, contours and shapes are not read. For a map, put a table beside it.

### Bars

```ts
import { createHistogram, stackLayers } from '@plotkit/core'
import { BarMark, Plot } from '@plotkit/three'

const names = ['Mon', 'Tue', 'Wed']
export const grouped = new Plot({ x: names }).add(
  new BarMark({ data: [3, 5, 2], barWidth: 0.36, offset: -0.2, fill: 'teal' }),
  new BarMark({ data: [4, 1, 6], barWidth: 0.36, offset: 0.2, fill: 'tomato' }),
)

const colors = ['teal', 'tomato']
export const stacked = new Plot({ x: names }).add(
  ...stackLayers([[3, 5, 2], [4, 1, 6]]).map((layer, i) => new BarMark({ ...layer, fill: colors[i]!, gap: 2 })),
)

// On their side, from one value to another: a timeline
export const across = new Plot({ y: names }).add(new BarMark({ data: [8, 9, 12], base: [2, 5, 7], direction: 'across', cornerRadius: 4, roundedCorners: 'all' }))

declare const values: Float32Array
const histogram = createHistogram(values)
export const counts = new Plot().add(new BarMark({ data: histogram, barWidth: histogram.binWidth, gap: 1 }))
```

A million bars or candles are fine: those narrower than a pixel (`mergeBelow`; 2 for candles) are drawn as one, which reaches as far as
the furthest of them, or runs from the first open to the last close. `mergeBelow: 0` draws each.

In a polar plot a bar is a piece of a ring: the same options draw a wind rose.

### Points coloured or filtered by a number

```ts
import { viridis } from '@plotkit/core'
import { Plot, ScatterMark } from '@plotkit/three'

declare const [x, y, temperatures]: Float32Array[]
export const points = new ScatterMark({ data: { x: x!, y: y!, values: temperatures! }, radius: 2, ramp: viridis, valueRange: [-10, 40] })
export const plot = new Plot().add(points)

// For a slider: a few numbers go to the GPU, however many points there are
export const showBetween = (low: number, high: number): void => points.setOptions({ filterRange: [low, high] })
```

Without a `ramp`, `filterRange` alone filters points of one `fill`. Points left out are not hit either. Prefer this to `fills`, which are
sent whole at each change.

When points hide each other, `new DensityMark({ data, ramp: viridis })` colours each place by how many there are, for millions of
them, live or not. `cellSize` is in pixels, `scale: linearScale` spreads the colours evenly, and `density.readCount(x, y)` is for a
tooltip.

### Trees, flows and maps

```ts
import { createColorScale, projectRegions, type RegionCollection, type TreeNode } from '@plotkit/core'
import { GaugeMark, Plot, SankeyMark, ShapeMark, SunburstMark, TreemapMark } from '@plotkit/three'

// A node with children counts for their sum; a colour goes down to the nodes under it
const data: TreeNode = { name: 'Disk', children: [{ name: 'Photos', children: [{ name: 'Trips', value: 40 }] }, { name: 'Mail', value: 15 }] }
export const tiles = new Plot({ margin: 0 }).add(new TreemapMark({ data, format: value => `${value} GB` }))
export const rings = new Plot({ projection: { innerRadius: 0.2 }, interactive: false }).add(new SunburstMark({ data }))

// Links name their nodes, or number them
export const flows = new Plot({ margin: 8 }).add(
  new SankeyMark({ nodes: [{ name: 'Gas' }, { name: 'Homes' }], links: [{ from: 'Gas', to: 'Homes', value: 3 }] }),
)

declare const countries: RegionCollection
declare const people: number[]
const readColor = createColorScale({ domain: [0, 1500] })
export const map = new Plot({ aspect: 1 }).add(
  new ShapeMark({ shapes: projectRegions(countries), fills: people.map(readColor), stroke: 'white', strokeWidth: 0.5 }),
)

export const gauge = new Plot({ projection: { startDegrees: -120, sweepDegrees: 240, innerRadius: 0.8 }, interactive: false }).add(
  new GaugeMark({ data: 72, fill: 'teal', text: '72%' }),
)
```

These marks set their own axes: give the plot no `x` or `y`. Only `WaterfallMark` and `ViolinMark` stand on yours. plotkit ships no
map: pass any GeoJSON.

### Legend and colour bar

```ts
import { viridis } from '@plotkit/core'
import { Chart, ColorBarMark, Legend, LineMark, ScatterMark } from '@plotkit/three'

declare const container: HTMLElement
declare const data: { x: Float32Array; y: Float32Array; values: Float32Array }
export const chart = new Chart({ container })
chart.add(
  new ScatterMark({ name: 'Measured', data, ramp: viridis }),
  new LineMark({ name: 'Expected', data: [2, 4, 8], stroke: 'tomato' }),
  new Legend({ place: 'topLeft' }),
  new ColorBarMark({ title: 'Load (kW)' }),
)
```

`Legend` lists the marks with a `name`; marks that share one share an entry. A click hides them, which refits automatic axes, and
pointing at a name fades the others; `interactive: false` turns both off. It is HTML, so a saved image leaves it out. It has a plain look
until you give it a `className`. For the slices of a pie, pass `entries: [{ name, color }]`. In a mark of your own, override `swatch`.

`ColorBarMark` shows the first ramp in the plot, flat or 3D, and follows its range. For another, pass its `mark`, or a `ramp` and a
`valueRange`. `edge` puts it on another side.

### Selecting points and bars

```ts
import { ClickSelect, LassoSelect } from '@plotkit/core'
import { Plot, ScatterMark } from '@plotkit/three'

declare const data: { x: Float32Array; y: Float32Array }
const points = new ScatterMark({ data, fill: 'teal' })
const select = (selected: readonly number[] | null): void => points.setOptions({ selected })
export const plot = new Plot().add(points)
plot.add(
  new LassoSelect({ keys: 'Shift', onSelect: parts => select(parts.find(({ mark }) => mark === points)?.indices ?? null) }),
  new ClickSelect({ onSelect: part => select(part && [part.index]) }),
  ...plot.createInteractions(),
)
```

`selected` of a scatter or of bars takes numbers in the order of the data, and fades the others. `DragSelect` gives the same for a box with
`onSelectParts`. `plot.findInside(outline)` finds what is inside any outline in pixels. All of them work on every mark with values, also in 3D.

### What the pointer is on

`plot.hit` is `{ mark, index }` for points, slices, tiles, nodes, shapes and stages, or null. It changes with `plot.cursor`, and
pointer events carry it as `hit`. A tree numbers its nodes as `listNodes(data)` does, a Sankey its nodes and then its links. Of a
line it is the sample nearest to the pointer, up to 12 pixels away. To read every line at one x, use `plot.cursor.x` instead.

```ts
import { listNodes, type TreeNode } from '@plotkit/core'
import type { Plot } from '@plotkit/three'

declare const [plot, data]: [Plot, TreeNode]
const nodes = listNodes(data)
plot.addEventListener('plotclick', ({ hit }) => {
  if (hit !== null) console.log(nodes[hit.index]?.node.name)
})
```

### Tooltips, and HTML at a value

```ts
import type { SampleSeries } from '@plotkit/core'
import { Anchor, type Chart, Tooltip } from '@plotkit/three'

declare const [chart, series, button]: [Chart, SampleSeries, HTMLButtonElement]
chart.add(
  // Follows the pointer. It has no style of its own: give it a class
  new Tooltip({
    className: 'tooltip',
    content: ({ x }) => {
      const index = series.findNearest(x)

      return index === null ? null : `${series.getY(index).toFixed(1)} kW`
    },
  }),
  // Stays at a value while the view moves, and hides outside the area
  new Anchor({ x: 4, y: 9, content: button }),
)
```

`content` gets `{ x, y, z, hit }` and returns a text, an element, or null to hide the tooltip. Text is never read as markup: build
an element for more than one style. `hit` is what `plot.hit` is, for the row of a point or a slice. Without `content`, fill
`tooltip.element` yourself. Both work in a `Plot3D`, and need a `PlotCanvas`: in a scene of your own they do not show. For
other HTML that follows a plot, extend `Overlay`.

### Several plots on one canvas

```ts
import { AxisView } from '@plotkit/core'
import { AxesMark, LineMark, Plot, type PlotCanvas, PlotGrid } from '@plotkit/three'

declare const canvas: PlotCanvas
declare const [load, heat]: [Float32Array, Float32Array]
const x = new AxisView({ domain: [0, 1000] })
// The areas line up, whatever their axes need
const grid = new PlotGrid({ rows: [2, 1] })
const top = new Plot({ x, y: [0, 1], region: grid.cell(0) })
const bottom = new Plot({ x, y: [0, 1], region: grid.cell(1), cursor: top.cursor })

top.add(new AxesMark({ x: 'Time' }), new LineMark({ data: load }))
bottom.add(new AxesMark({ x: 'Time' }), new LineMark({ data: heat }))
canvas.add(top, bottom)
```

`region: { left: 0.5, width: 0.5 }` puts a plot anywhere, in fractions of the canvas. For a plot per category, see `small-multiples`.

### An overview slider

```ts
import type { SampleSeries } from '@plotkit/core'
import { AxesMark, Chart, LineMark, RangeSliderMark } from '@plotkit/three'

declare const [top, bottom, data]: [HTMLElement, HTMLElement, SampleSeries]
// The same side margins line the two areas up
const margin = { left: 48, right: 16 }
export const detail = new Chart({ container: top, margin }).add(new AxesMark(), new LineMark({ data }))
export const overview = new Chart({ container: bottom, margin: { ...margin, top: 4, bottom: 4 } })

overview.add(new LineMark({ data }), new RangeSliderMark({ view: detail.plot.x }))
```

Give it the view of the detail, never the overview's own, and give the two plots different views. Dragging an edge or the range moves
the detail, a press outside brings the range there, a double click shows everything, and the arrows, `+` and `-` do it with keys. It
brings its interaction, `DragRange` of `@plotkit/core`, which replaces the overview's zoom and pan. `axis: 'y'` slides along y. To start
on a part, call `detail.plot.x.setRange(start, end)` on a view with a `domain`.

### Polar

```ts
import { GridMark, LineMark, Plot, PolarAxisMark } from '@plotkit/three'

declare const data: { x: number[]; y: number[] }
// x turns clockwise from the top, y goes out from the centre
export const plot = new Plot({ x: [0, 360], y: [0, 50], projection: { startDegrees: 0, sweepDegrees: 360, innerRadius: 0.1 } })
plot.add(new GridMark(), new LineMark({ data, closed: true }), new PolarAxisMark())
```

`projection: 'polar'` takes the defaults. Names around the circle, `x: ['Speed', 'Range', 'Price']`, make a radar chart.

### A readout elsewhere, and a handle to drag

```ts
import { Plot, RuleMark } from '@plotkit/three'

declare const plot: Plot
declare const output: HTMLOutputElement
plot.cursor.subscribe(() => {
  output.textContent = plot.cursor.active ? plot.cursor.y.toFixed(2) : ''
})

let limit = 60
let isDragging = false
const rule = new RuleMark({ y: limit, stroke: 'tomato' })

plot.add(rule)
plot.addEventListener('plotpointerdown', event => {
  if (Math.abs(plot.toPixels(0, limit)[1] - event.yPixels) > 8) return

  // The plot does not pan while the pointer is captured
  event.capture()
  isDragging = true
})
plot.addEventListener('plotpointermove', event => {
  if (!isDragging) return

  limit = event.y
  rule.setOptions({ y: limit })
})
plot.addEventListener('plotpointerup', () => {
  isDragging = false
})
```

### Something at each frame

Data that arrives by itself needs no loop: append it, and the chart draws. To compute it at each frame, use the canvas's:

```ts
import { SampleSeries } from '@plotkit/core'
import type { Chart } from '@plotkit/three'

declare const chart: Chart
declare const signal: SampleSeries

export const stop = chart.canvas.onFrame((seconds, deltaSeconds) => {
  signal.append(seconds, Math.sin(seconds * 3))
  if (deltaSeconds > 0) chart.plot.x.setRange(seconds - 10, seconds)
})
```

What it changes is drawn in the same frame. It is not called, and its clock stands still, while the canvas is off screen or the tab
hidden. A frame counts for at most 0.1 seconds. `onFrame(callback, { fps: 30 })` calls it less often. Call `stop()` to end it.

### Save it as an image

```ts
import type { Chart } from '@plotkit/three'

declare const chart: Chart
// As on the page, or laid out at a size of its own: more room gets more ticks, and text keeps its size
export const asShown = chart.canvas.toBlob()
export const forAPost = chart.canvas.toBlob({ width: 1200, height: 630, pixelRatio: 2, background: 'white' })
export const forPrint = chart.canvas.toBlob({ pixelRatio: 4, background: 'white' })
```

The background is transparent without one. `type: 'image/jpeg'` and `quality` make a JPEG. HTML over the canvas, such as a tooltip, is
not in the picture: use a `LabelMark` for text that should be. Call it after the first frame, on a canvas on the page.

### In a scene of your own

`Plot` is an `Object3D` from its bottom left corner, one unit per pixel. It needs three's `WebGPURenderer` (from `three/webgpu`),
which also draws on WebGL2.

```ts
import { Plot } from '@plotkit/three'
import type { Camera, Scene } from 'three'
import type { WebGPURenderer } from 'three/webgpu'

declare const [renderer, scene, camera]: [WebGPURenderer, Scene, Camera]
const plot = new Plot({ x: [0, 1], y: [0, 1], ink: '#ffffff' })

plot.setSize(400, 240, 2)
plot.scale.setScalar(0.01)
scene.add(plot)

export const render = (): void => {
  plot.prepare(renderer)
  renderer.render(scene, camera)
}
```

## Common mistakes

- **A container without a height.** The canvas is laid over it and does not hold it open: nothing shows.
- **A `WebGLRenderer` in a scene of your own.** The marks are node materials: use `WebGPURenderer`.
- **One canvas for a whole page of charts, to save contexts.** Not needed: every `PlotCanvas` shares one device.
- **One interaction added, and the drag no longer pans.** Yours replaced the default ones: add `createDefaultInteractions()` too.
- **A new mark for each update.** Append to its series, or call `setOptions`.
- **A second y axis on the wrong scale.** Give the mark and its `AxisMark` the same view: `new LineMark({ data, yView: second })` and
  `new AxisMark({ edge: 'right', view: second })`.

## Completion

Check that `chart.canvas.backend` is not null after the first frames, that the chart fills its container at two sizes, and that
`chart.dispose()` runs when it goes away.
