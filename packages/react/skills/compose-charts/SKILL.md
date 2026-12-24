---
name: compose-charts
description: >
  Use when building charts in a React app with plotkit: line, area, scatter, bar, stacked, pie, candlestick, box plot,
  violin, waterfall, histogram, heatmap, polar, gauge, treemap, sunburst, Sankey, network, org chart, funnel, map or real-time charts, zoom and pan bound to keys, linked charts, tooltips and crosshairs, HTML
  over a chart, dragging a threshold, an overview slider (range selector, minimap, brush), saving a chart as an image, keyboard and screen reader access, dark mode, server rendering, or a chart in a React Three Fiber scene.
metadata:
  purpose: 'Documents @plotkit/react: Chart, PlotCanvas, Plot, the mark and interaction components, hooks, Tooltip, Anchor and ScenePlot.'
  type: framework
  framework: 'react'
  library: '@plotkit/react'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/react/src/Chart.tsx'
  - 'Romainlg29/plotkit:packages/react/src/PlotCanvas.tsx'
  - 'Romainlg29/plotkit:packages/react/src/Plot.tsx'
  - 'Romainlg29/plotkit:packages/react/src/marks.ts'
  - 'Romainlg29/plotkit:packages/react/src/interactions.ts'
  - 'Romainlg29/plotkit:packages/react/src/hooks.ts'
  - 'Romainlg29/plotkit:packages/react/src/useAnimationFrame.ts'
  - 'Romainlg29/plotkit:packages/react/src/Anchor.tsx'
  - 'Romainlg29/plotkit:packages/react/src/fiber/ScenePlot.tsx'
requires:
  - '@plotkit/core#views-and-data'
---

# Compose charts in React

`<Chart>` holds marks and interactions. Their props are the options of the classes in `@plotkit/three` (`<Line>` is `LineMark`,
`<Bars>` is `BarMark`…) and `@plotkit/core` (`<WheelZoom>`…). For large or live data, read `@plotkit/core#views-and-data`; for
surfaces and points in space, `compose-3d-charts`.

## Setup

```tsx
import { Area, Axes, Chart, Crosshair, Line } from '@plotkit/react'

export const Load = ({ values }: { values: Float32Array }) => (
  // It fills its parent: give it, or the parent, a height
  <Chart label="Load over a day" style={{ height: 300 }}>
    <Axes x="Time (s)" y={{ title: 'Load', format: value => `${value}%` }} grid="y" />
    <Area data={values} fill="var(--accent)" opacity={0.3} baseOpacity={0} />
    <Line data={values} stroke="var(--accent)" />
    <Crosshair lines="x" />
  </Chart>
)
```

The axes fit what the marks draw. Give `x` or `y` to set one: `y={[0, 100]}`, names in a row (`x={['Mon', 'Tue']}`), or the options
of a view (`x={{ domain, scale }}`).

`<Chart>` is a `<PlotCanvas>` with one `<Plot>`. Write those two yourself for several plots on one canvas, each with a `region`. `usePlotGrid` lines them up, and
`<SmallMultiples>` draws one per category: see `small-multiples`.

Axes and text take the CSS `color` and `font-family` around the canvas, and colours can be CSS variables. Both follow a change of
class, style or `data-theme` on the page's root, so dark mode needs nothing more. It renders on a server as an empty box.

## Marks

| Component | Draws |
| --- | --- |
| `<Line>`, `<Area>` | With `curve="smooth"` or `"step"`. A list as the `base` of an area makes a band |
| `<Bars>` | `offset` for groups, `base` for ranges, `direction="across"` for bars on their side |
| `<Scatter>`, `<Segments>` | Symbols with `sizes`, and coloured or filtered by `values`; separate lines |
| `<Pie>` | Parts of a whole, in a chart with `projection="polar"` or `projection={{ innerRadius: 0.6 }}` |
| `<Candlesticks>`, `<BoxPlot>`, `<ErrorBars>` | Prices, spreads of raw values, margins of error |
| `<Violins>`, `<Waterfall>` | How raw values spread, as shapes; what makes a total change |
| `<Treemap>`, `<Sunburst>`, `<Tree>` | A tree as tiles, as rings (with a `projection`), as an org chart |
| `<Sankey>`, `<Network>` | `nodes` and `links`: flows as thick as their values, or linked things close together |
| `<Funnel>`, `<Gauge>` | What is left after each stage; how far along one value or several are |
| `<Shapes>` | Filled shapes in one draw: a map, from GeoJSON with `projectRegions` |
| `<Trend>`, `<Vectors>`, `<Streamlines>` | Trends and fields: see `compose-scientific-charts` |
| `<Density>` | How many points are in each place, for millions that would hide each other |
| `<Heatmap>`, `<Contours>` | A `GridData` as colours, and lines of equal value |
| `<Band>`, `<Rule>`, `<Polygon>`, `<Label>`, `<Labels>` | Ranges, limits, shapes and texts |
| `<RangeSlider>` | Handles over a small chart of all the data, which move the view of another |
| `<Axes>`, `<Grid>`, `<Axis>`, `<PolarAxis>`, `<Crosshair>` | What frames the data |

## Core patterns

### Zoom, pan and keys

Without any interaction, dragging pans, the wheel and two fingers zoom, and a double click resets. Each is a component, and
adding one replaces them all:

```tsx
import { Axes, Chart, DefaultInteractions, DragPan, DragZoom, KeyPan, KeyReset, KeyZoom, Line, WheelZoom } from '@plotkit/react'

export const Explore = ({ values, zoomKey }: { values: Float32Array; zoomKey: string }) => (
  <Chart style={{ height: 300 }}>
    <Axes />
    <Line data={values} />
    {/* Held while the wheel turns or the pointer drags */}
    <WheelZoom axes="x" keys={zoomKey} />
    <DragZoom keys={['Shift', 'b']} />
    <DragPan axes="x" />
    {/* Pressed, with the pointer over the chart or the focus on it */}
    <KeyZoom zoomIn="i" zoomOut="o" />
    <KeyPan />
    <KeyReset press="Escape" />
  </Chart>
)

export const InAPage = ({ values }: { values: Float32Array }) => (
  <Chart style={{ height: 300 }}>
    <Line data={values} />
    {/* The default ones, with a plain wheel left to the page */}
    <DefaultInteractions axes="x" wheelKeys="Mod" />
  </Chart>
)
```

Keys are names of `KeyboardEvent.key`, `'Space'`, or `'Mod'` for Control or Command, joined by a plus: `'Control+Shift'`.
`<DragSelect axes="x" onSelect={({ x }) => …} />` hands the app the values dragged over. `interactive={false}` turns everything
off. For a button, call `plot.zoomBy(2)` and `plot.resetView()` on the chart's `ref`. For a gesture of your own, extend
`Interaction` and pass it to `createInteractionComponent`.

### Read values with the keyboard and a screen reader

```tsx
import { Axes, Chart, Crosshair, DefaultInteractions, KeyRead, Line } from '@plotkit/react'

export const Visits = ({ shop, blog }: { shop: Float32Array; blog: Float32Array }) => (
  <Chart label="Visits per day" style={{ height: 300 }}>
    <Axes x="Day" y="Visits" />
    <Line data={shop} name="Shop" stroke="teal" />
    <Line data={blog} name="Blog" stroke="tomato" />
    <Crosshair />
    <DefaultInteractions />
    <KeyRead />
  </Chart>
)
```

It is off until you add it, as it makes the chart a stop for Tab. With the focus, the arrows go from value to value and from series to
series, Page Up and Page Down further, Home and End to the ends; Escape stops. Crosshairs and tooltips follow, and a screen reader says
`Shop. 12: 340`, as the axes' `format` writes it. Give every mark a `name`. In another language, pass `hint` and `format`. `<KeyPan>` uses
the arrows too, and the first of the two gets a key: give it others.

### Rows, stacks and histograms

```tsx
import { createTimeScale, pickColumns, stackLayers } from '@plotkit/core'
import { Axes, Bars, Chart, Line } from '@plotkit/react'

const COLORS = ['teal', 'tomato']
const TIME = { scale: createTimeScale() }

// Dates become milliseconds. The same rows give the same columns, so this needs no useMemo
export const History = ({ rows }: { rows: { day: Date; load: number }[] }) => (
  <Chart x={TIME}>
    <Axes />
    <Line data={pickColumns(rows, { x: 'day', y: 'load' })} />
  </Chart>
)

const layers = stackLayers([[3, 5, 2], [4, 1, 6]])

export const Stacked = () => (
  <Chart x={['Mon', 'Tue', 'Wed']}>
    <Axes grid="y" />
    {layers.map((layer, i) => (
      <Bars key={COLORS[i]} {...layer} fill={COLORS[i]} gap={2} />
    ))}
  </Chart>
)
```

`createHistogram(values)` gives the `data` of `<Bars>` and its `binWidth`. `<BoxPlot data={groups}>` takes raw values.
Bars and candles too narrow to see are drawn as one (`mergeBelow`), so a million of them pan at 60 fps.

### Selecting points and bars

```tsx
import { Chart, ClickSelect, DefaultInteractions, LassoSelect, Scatter } from '@plotkit/react'
import { useState } from 'react'

export const Selectable = ({ data }: { data: { x: Float32Array; y: Float32Array } }) => {
  const [selected, setSelected] = useState<readonly number[] | null>(null)

  return (
    <Chart>
      <Scatter data={data} selected={selected} />
      <LassoSelect keys="Shift" onSelect={([first]) => setSelected(first?.indices ?? null)} />
      <ClickSelect onSelect={part => setSelected(part && [part.index])} />
      <DefaultInteractions />
    </Chart>
  )
}
```

`selected` (of `<Scatter>` and `<Bars>`) fades the others. With several marks, each entry says its `mark`, which has the `name` you gave it.
For a box, use `onSelectParts` of `<DragSelect>`.

### Legend and colour bar

```tsx
import { GridData } from '@plotkit/core'
import { Axes, Chart, ColorBar, Heatmap, Legend, Line } from '@plotkit/react'

export const Loads = ({ north, south }: { north: number[]; south: number[] }) => (
  <Chart>
    <Axes />
    <Line name="North" data={north} stroke="teal" />
    <Line name="South" data={south} stroke="tomato" />
    <Legend />
  </Chart>
)

export const LoadMap = ({ grid }: { grid: GridData }) => (
  <Chart>
    <Heatmap data={grid} />
    <ColorBar title="Load (kW)" />
  </Chart>
)
```

`<Legend>` lists the marks with a `name`: a click hides one, pointing at it fades the others. Pass `entries={[{ name, color }]}` for the
slices of a pie. `<ColorBar>` explains the first ramp in the plot.

### Points coloured or filtered by a number

```tsx
import { viridis } from '@plotkit/core'
import { Axes, Chart, Scatter } from '@plotkit/react'

type Columns = { x: Float32Array; y: Float32Array; values: Float32Array }

// Moving the filter or the colours costs the same for a hundred points and for a million
export const Warm = ({ data, warmest }: { data: Columns; warmest: number }) => (
  <Chart>
    <Axes />
    <Scatter data={data} radius={2} ramp={viridis} valueRange={[-10, 40]} filterRange={[20, warmest]} />
  </Chart>
)
```

`values` is a number per sample, in the data or as a prop. Keep `data` the same object between renders. Prefer this to `fills`.

### Trees, flows and maps

```tsx
import { listNodes, type TreeNode } from '@plotkit/core'
import { Chart, Tooltip, Treemap, useHit } from '@plotkit/react'

const disk: TreeNode = { name: 'Disk', children: [{ name: 'Photos', children: [{ name: 'Trips', value: 40 }] }, { name: 'Mail', value: 15 }] }
const nodes = listNodes(disk)

// It renders again when the pointer moves: keep it small
const Readout = () => {
  const node = nodes[useHit()?.index ?? -1]

  return node === undefined ? null : <>{node.node.name}: {node.value} GB</>
}

export const Disk = () => (
  <Chart label="What fills the disk" margin={0}>
    <Treemap data={disk} />
    <Tooltip className="tooltip"><Readout /></Tooltip>
  </Chart>
)
```

Keep the data outside the component or in `useMemo`: another object is laid out again. These marks set their own axes, so give the
chart no `x` or `y`; only `<Waterfall>` and `<Violins>` stand on yours. `useHit` also works for scatters, pies, shapes, funnels and
networks, bars and areas, and the nearest line. `useNearestSample` reads one series at the pointer's x, however far it is. Options are in `draw-charts` of `@plotkit/three`.

### Linked charts

```tsx
import { Chart, Crosshair, Line, useAxisView, useCursor } from '@plotkit/react'

export const Linked = ({ rows }: { rows: { name: string; values: Float32Array }[] }) => {
  // Without a domain, it fits what all of the charts draw
  const x = useAxisView()
  const cursor = useCursor()

  return rows.map(({ name, values }) => (
    <Chart key={name} label={name} x={x} cursor={cursor} style={{ height: 160 }}>
      <Line data={values} />
      <Crosshair lines="x" />
    </Chart>
  ))
}
```

### Overview slider

```tsx
import { Axes, Chart, Line, RangeSlider, useAxisView } from '@plotkit/react'

// The same side margins line the two areas up
const margin = { left: 48, right: 16 }

export const Explore = ({ values }: { values: Float32Array }) => {
  const x = useAxisView()

  return (
    <>
      <Chart x={x} margin={margin} style={{ height: 300 }}><Axes /><Line data={values} /></Chart>
      <Chart margin={{ ...margin, top: 4, bottom: 4 }} style={{ height: 60 }}>
        <Line data={values} />
        {/* The view of the other chart: this one keeps its own, which shows everything */}
        <RangeSlider view={x} />
      </Chart>
    </>
  )
}
```

Drag an edge or the range, press elsewhere to go there, double click to show everything; the arrows, `+` and `-` work too.

### Tooltip

`useNearestSample` and `useCursorValue` render their component on each move: call them in a small component inside the
tooltip, not in the one that renders the chart.

```tsx
import type { SampleData } from '@plotkit/core'
import { Chart, Line, Tooltip, useNearestSample } from '@plotkit/react'

const Value = ({ data }: { data: SampleData }) => {
  const sample = useNearestSample(data)

  return sample === null ? null : <strong>{sample.y.toFixed(2)}</strong>
}

export const WithTooltip = ({ data }: { data: SampleData }) => (
  <Chart>
    <Line data={data} />
    <Tooltip className="tooltip"><Value data={data} /></Tooltip>
  </Chart>
)
```

`sample.index` finds the row it came from. `<Anchor x={4} y={9}>` keeps any HTML at a value while the view moves. They wrap `Tooltip` and
`Anchor` of `@plotkit/three`.

### Live data

Keep the series outside React's state, and append to it. The chart draws; no component renders.

```tsx
import { SampleSeries } from '@plotkit/core'
import { Chart, Line, useAxisView, useInstance } from '@plotkit/react'
import { useEffect } from 'react'

export const Live = ({ listen }: { listen: (onSample: (seconds: number, value: number) => void) => () => void }) => {
  const series = useInstance(() => new SampleSeries({ capacity: 100_000 }), [])
  const x = useAxisView({ domain: [0, 10], clamp: false })

  useEffect(
    () =>
      listen((seconds, value) => {
        series.append(seconds, value)
        x.setRange(seconds - 10, seconds)
      }),
    [listen, series, x],
  )

  return (
    <Chart x={x} y={[-1, 1]} interactive={false}>
      <Line data={series} />
    </Chart>
  )
}
```

### At each frame

`useAnimationFrame` is Fiber's `useFrame` for a chart on a page. Call it in a component inside the chart; what it changes is drawn
in the same frame.

```tsx
import { SampleSeries } from '@plotkit/core'
import { Axes, Chart, Line, useAnimationFrame, useInstance, usePlot } from '@plotkit/react'

const Signal = () => {
  const plot = usePlot()
  const series = useInstance(() => new SampleSeries({ capacity: 1000 }), [])

  useAnimationFrame(seconds => {
    series.append(seconds, Math.sin(seconds * 3))
    plot.x.setRange(seconds - 10, seconds)
  })

  return <Line data={series} />
}

export const Animated = () => (
  <Chart x={{ domain: [0, 10], clamp: false }} y={[-1, 1]} interactive={false}>
    <Axes />
    <Signal />
  </Chart>
)
```

- `seconds` counts from the first call, and the second argument is the time since the last one. A frame counts for at most 0.1 seconds.
- It stops, and so does its clock, while the chart is off screen or the tab hidden. Receive a socket's samples in an effect instead.
- `useAnimationFrame(callback, { fps: 30 })` calls it at most 30 times a second, for data that comes at a pace of its own: a
  row of a spectrogram, a reading. No `setInterval`, which goes on off screen.
- `useAnimationFrame(callback, { enabled: isPlaying })` pauses it while false, and goes on from the same time: for a button, or for
  readers who prefer reduced motion. It goes with `fps`: `{ fps: 30, enabled: isPlaying }`.
- Never set React state in it. Allocate nothing either: it runs 60 times a second or more.

### A threshold to drag

```tsx
import { Chart, Rule } from '@plotkit/react'
import { useRef, useState } from 'react'

export const Threshold = () => {
  const [limit, setLimit] = useState(60)
  const isDragging = useRef(false)

  return (
    <Chart
      x={[0, 1]}
      y={[0, 100]}
      onPointerDown={event => {
        if (Math.abs(event.plot.toPixels(0, limit)[1] - event.yPixels) > 8) return

        event.capture()
        isDragging.current = true
      }}
      onPointerMove={event => isDragging.current && setLimit(event.y)}
      onPointerUp={() => (isDragging.current = false)}
    >
      <Rule y={limit} stroke="tomato" />
    </Chart>
  )
}
```

### Save it as an image

`canvasRef` is the canvas of a chart. Its `toBlob` lays the chart out at any size, with text as large as on the page.

```tsx
import { Chart, Line } from '@plotkit/react'
import type { PlotCanvas } from '@plotkit/three'
import { useRef } from 'react'

export const Shareable = ({ values, share }: { values: Float32Array; share: (image: Blob) => void }) => {
  const canvas = useRef<PlotCanvas>(null)
  const makeImage = async () => {
    if (canvas.current !== null) share(await canvas.current.toBlob({ width: 1200, height: 630, pixelRatio: 2, background: 'white' }))
  }

  return (
    <>
      <button type="button" onClick={() => void makeImage()}>Share</button>
      <Chart canvasRef={canvas}><Line data={values} /></Chart>
    </>
  )
}
```

HTML over the chart, such as `<Tooltip>` and `<Anchor>`, is not in the picture; `<Label>` is.

### In a React Three Fiber scene

`<ScenePlot>` needs Fiber 10, whose `Canvas` draws with WebGPU.

```tsx
import { Axis, Line } from '@plotkit/react'
import { ScenePlot } from '@plotkit/react/fiber'
import { Canvas } from '@react-three/fiber'

export const Panel = ({ values }: { values: Float32Array }) => (
  <Canvas>
    <ScenePlot width={400} height={240} scale={0.01} x={[0, values.length - 1]} y={[0, 1]} ink="white">
      <Line data={values} />
      <Axis edge="bottom" />
    </ScenePlot>
  </Canvas>
)
```

To animate it, append to its series in Fiber's own `useFrame`, from a component inside `<ScenePlot>`. `useAnimationFrame` is for charts
on a page, and throws there.

The pointer moves its cursor there. Panning and zooming are for charts on a page: in a scene they belong to the camera.

## Common mistakes

- **No height.** `<Chart>` fills its parent; in a parent without a height it is 0 pixels tall.
- **Large arrays made in the render.** `data={rows.map(…)}` is another array each time, read again in full: memoize it. Short
  ones such as `x={[0, 10]}`, and lists of names, are compared by value.
- **The view in state.** `x={[start, end]}` sets the whole domain. To move the view, call `view.setRange`.
- **One interaction added, and the drag no longer pans.** Yours replaced the default ones: add `<DefaultInteractions />` too.
- **`useAxisRange` or `useNearestSample` in the component that renders the chart.** Move them down to what shows the value.
- **Wrapping it in Fiber's `<Canvas>`.** Only `<ScenePlot>` goes there.
- **A mark added later paints on top.** Give it a `layer`.
