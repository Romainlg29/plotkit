# plotkit

GPU charts for [three.js](https://threejs.org) and React, made of small parts you compose. WebGPU first, WebGL2 where there is none.

![The playground: lines, areas, bars, scatters, box plots, a donut, a heatmap with contours and candlesticks](docs/images/gallery.webp)

![Diagrams: a treemap, a Sankey, a sunburst, a world map, a network, an org chart, a funnel, a gauge, violins, a waterfall, rings and a calendar](docs/images/gallery-diagrams.webp)

![In 3D: a landscape over its map, points, bars, a live spectrum, a surface, a million points and paths](docs/images/gallery-3d.webp)

**[Read the docs](https://romainlg29.github.io/plotkit/)**, with live examples, or
[try the playground](https://romainlg29.github.io/plotkit/playground/).

- **Fast.** A pan or a zoom writes a few numbers to the GPU, whatever the size of the data: panning a chart of a million samples
  costs the CPU well under a tenth of a millisecond ([measured](docs/DESIGN.md#measured)). A chart at rest costs nothing.
- **Live.** Append to a stream of a million samples at every frame: about half a millisecond of the CPU for 20,000 more.
- **Composable.** A chart is marks inside a plot: lines, areas, bands, scatters, bars of every kind, pies, candlesticks, box
  plots, violins, heatmaps, treemaps, sunbursts, Sankeys, networks, org charts, funnels, gauges, maps, or your own. Axes fit the data by themselves.
- **3D.** Surfaces, points, paths and bars in space, from the same parts: `<Chart3D><Axes3D /><Surface data={heights} /></Chart3D>`.
  Turning a million points costs the CPU 0.15 ms a frame.
- **Your keys.** Zoom, pan, box zoom, selection and reset are components too: `<WheelZoom axes="x" keys="Shift" />`. Bind each to
  any key, button or wheel, or write another.
- **Science.** Trend lines with their confidence, vector fields, streamlines, isosurfaces and volumes: `<Volume data={scan} ramp={inferno} />`.
- **Animated.** `transition` on a mark moves it, and the axes with it, to new data. Readers who ask for less motion see the end at once.
- **Side by side.** `SmallMultiples` draws one plot per category, with axes, zoom and cursor in common.
- **For print.** `toSvg(canvas)` writes a chart as an SVG file with texts that can be edited, and `canvas.toBlob()` as a PNG of any size.
- **Linked.** Two charts that share a view pan and zoom together. The same marks work in a polar plot and in a 3D scene.
- **Made for a page of charts.** Every canvas shares one GPU device, and only the ones on screen draw.

It is in **beta**: names can still change. `@plotkit/react` takes React 19.2 and up.

## With React

```sh
npm i @plotkit/core@beta @plotkit/three@beta @plotkit/react@beta three@0.187
```

With TypeScript, add three's types: `npm i -D @types/three@0.187`.

```tsx
import { Axes, Chart, Crosshair, DragPan, KeyReset, Line, WheelZoom } from '@plotkit/react'

export const Load = ({ values }: { values: Float32Array }) => (
  <Chart label="Load over a day" style={{ height: 300 }}>
    <Axes x="Time (s)" y="Load (kW)" />
    <Line data={values} stroke="var(--accent, #257de0)" />
    <Crosshair lines="x" />

    <WheelZoom axes="x" keys="Shift" />
    <DragPan axes="x" />
    <KeyReset press="r" />
  </Chart>
)
```

Leave the last three out for the usual ones: drag, wheel, pinch and double click. In a [React Three Fiber](https://r3f.docs.pmnd.rs) scene, put the same marks in a `<ScenePlot>` from `@plotkit/react/fiber`.

## With three.js

```sh
npm i @plotkit/core@beta @plotkit/three@beta three@0.187
```

With TypeScript, add three's types: `npm i -D @types/three@0.187`.

```ts
import { AxesMark, Chart, LineMark } from '@plotkit/three'

const values = Float32Array.from({ length: 1_000_000 }, (_, i) => Math.sin(i / 50_000))
const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')! })

chart.add(new AxesMark(), new LineMark({ data: values, stroke: '#257de0' }))
```

A `Chart` is a `PlotCanvas` with one `Plot`. `Plot` is an `Object3D`: add it to a scene of your own and call `plot.prepare(renderer)` before each render.

## Packages

| Package | What it is |
| --- | --- |
| [`@plotkit/core`](packages/core) | Scales, views, data and interactions, with no renderer and no framework |
| [`@plotkit/three`](packages/three) | Plots, marks and canvases as three.js classes, and the shader parts for marks of your own |
| [`@plotkit/react`](packages/react) | The same as components and hooks |

Each ships [Agent Skills](https://agentskills.io) that teach a coding agent to use it:
[views and data](packages/core/skills/views-and-data/SKILL.md), [charts with three.js](packages/three/skills/draw-charts/SKILL.md),
[in 3D](packages/three/skills/draw-3d-charts/SKILL.md), [scientific charts](packages/three/skills/scientific-charts/SKILL.md), [transitions](packages/three/skills/animate-charts/SKILL.md),
[small multiples](packages/three/skills/small-multiples/SKILL.md), [files](packages/three/skills/export-charts/SKILL.md), [marks of your own](packages/three/skills/custom-marks/SKILL.md),
and with React [charts](packages/react/skills/compose-charts/SKILL.md), [in 3D](packages/react/skills/compose-3d-charts/SKILL.md), [scientific charts](packages/react/skills/compose-scientific-charts/SKILL.md),
[transitions](packages/react/skills/animate-charts/SKILL.md), [small multiples](packages/react/skills/small-multiples/SKILL.md) and [files](packages/react/skills/export-charts/SKILL.md).

## Working on it

```sh
pnpm install
pnpm dev   # the playground on http://localhost:5173
```

See [CONTRIBUTING.md](CONTRIBUTING.md), and [docs/DESIGN.md](docs/DESIGN.md) for how it works. [MIT](LICENSE).
