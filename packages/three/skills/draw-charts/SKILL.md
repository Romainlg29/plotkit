---
name: draw-charts
description: >
  Use when drawing charts with three.js and no framework, on WebGPU or WebGL2: line, area, scatter, bar, heatmap, polar or
  spectrum charts, several plots on one canvas, thresholds and bands, crosshairs and tooltips, dragging a handle, a chart
  inside a 3D scene, saving a picture, or a page with many fast charts.
metadata:
  purpose: 'Documents @plotkit/three: Plot, PlotCanvas, the marks, pointer events and drawing in a scene.'
  type: framework
  framework: 'three'
  library: '@plotkit/three'
  library_version: '0.0.0'
sources:
  - 'Romainlg29/plotkit:packages/three/src/Plot.ts'
  - 'Romainlg29/plotkit:packages/three/src/PlotCanvas.ts'
  - 'Romainlg29/plotkit:packages/three/src/PlotEvents.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/Mark.ts'
  - 'Romainlg29/plotkit:apps/playground/src/scenes/vanilla.ts'
requires:
  - '@plotkit/core#views-and-data'
---

# Draw charts with three.js

A chart is a `PlotCanvas` that holds `Plot`s that hold marks. For data and axes, read `@plotkit/core#views-and-data`.

## Setup

```ts
import { AxisMark, CrosshairMark, GridMark, LineMark, Plot, PlotCanvas } from '@plotkit/three'

declare const values: Float32Array
const plot = new Plot({ x: [0, values.length - 1], y: [0, 100] })

plot.add(
  new GridMark(),
  new LineMark({ data: values, stroke: 'var(--accent, #257de0)', width: 2 }),
  new AxisMark({ edge: 'bottom', title: 'Time (s)' }),
  new AxisMark({ edge: 'left', format: value => `${value}%` }),
  new CrosshairMark({ lines: 'x' }),
)

// The container needs a height of its own
export const canvas = new PlotCanvas({ container: document.querySelector<HTMLElement>('#chart')!, label: 'Load' })
canvas.add(plot)
```

The canvas follows its container's size, `color` and `font-family`, and draws when something changes. Never write a render loop
for it. Call `canvas.dispose()` when the chart goes away.

## Marks

| Mark | Draws |
| --- | --- |
| `LineMark` | A line; `closed` for an outline, `dash: [6, 4]` |
| `AreaMark` | From samples down to `base`; `baseOpacity: 0` fades it |
| `ScatterMark` | A symbol per sample, with `sizes` and `fills` per sample; `findAt` tells which is under the pointer |
| `BarMark` | A bar per sample; `offset` and `barWidth` for groups |
| `HeatmapMark` | A `GridData` as colours; `readValue` reads one |
| `BandMark`, `RuleMark` | A shaded range, a line at one value |
| `PolygonMark` | A filled shape |
| `LabelMark` | Texts at values |
| `GridMark`, `AxisMark`, `PolarAxisMark`, `CrosshairMark` | What frames the data |

Marks paint in the order they are added; `layer` overrides it. Change one with `mark.setOptions({ stroke: 'tomato' })`, take it away
with `plot.remove(mark)` then `mark.dispose()`.

## Core patterns

### Several plots on one canvas

```ts
import { AxisView } from '@plotkit/core'
import { AxisMark, LineMark, Plot, PlotCanvas } from '@plotkit/three'

declare const canvas: PlotCanvas
declare const [load, heat]: [Float32Array, Float32Array]
const x = new AxisView({ domain: [0, 1000] })
// The same side margins line the two areas up
const margin = { left: 48, right: 16 }
const top = new Plot({ x, y: [0, 1], region: { height: 0.5 }, margin })
const bottom = new Plot({ x, y: [0, 1], region: { top: 0.5 }, margin, cursor: top.cursor })

top.add(new LineMark({ data: load }))
bottom.add(new LineMark({ data: heat }), new AxisMark({ edge: 'bottom' }))
canvas.add(top, bottom)
```

### Polar

```ts
import { GridMark, LineMark, Plot, PolarAxisMark } from '@plotkit/three'

declare const data: { x: number[]; y: number[] }
// x turns clockwise from the top, y goes out from the centre
export const plot = new Plot({ x: [0, 360], y: [0, 50], projection: { startDegrees: 0, sweepDegrees: 360, innerRadius: 0.1 } })
plot.add(new GridMark(), new LineMark({ data, closed: true }), new PolarAxisMark())
```

### A readout, and a handle to drag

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

### Gestures

Dragging pans, the wheel and two fingers zoom, a double-click resets; over an axis, only that axis moves. Set
`gestures: { pan: 'x', zoom: 'x', wheel: 'with-control' }` to change it, or `gestures: 'none'`.

## Common mistakes

- **A container without a height.** The canvas is laid over it and does not hold it open: nothing shows.
- **A `WebGLRenderer` in a scene of your own.** The marks are node materials: use `WebGPURenderer`.
- **One canvas for a whole page of charts, to save contexts.** Not needed: every `PlotCanvas` shares one device.
- **A new mark for each update.** Append to its series, or call `setOptions`.
- **A second y axis on the wrong scale.** Give the mark and its `AxisMark` the same view: `new LineMark({ data, y: second })` and
  `new AxisMark({ edge: 'right', view: second })`.

## Completion

Check that `canvas.backend` is not null after the first frames, that the chart fills its container at two sizes, and that
`canvas.dispose()` runs when it goes away.
