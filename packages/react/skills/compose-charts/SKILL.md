---
name: compose-charts
description: >
  Use when building charts in a React app with plotkit: line, area, scatter, bar, heatmap, polar or real-time charts,
  linked charts that pan and zoom together, tooltips and crosshairs, HTML over a chart, dragging a threshold, CSS variables
  and dark mode, server rendering, or a chart inside a React Three Fiber scene.
metadata:
  purpose: 'Documents @plotkit/react: PlotCanvas, Plot, the mark components, hooks, Tooltip, Anchor and ScenePlot.'
  type: framework
  framework: 'react'
  library: '@plotkit/react'
  library_version: '0.0.0'
sources:
  - 'Romainlg29/plotkit:packages/react/src/PlotCanvas.tsx'
  - 'Romainlg29/plotkit:packages/react/src/Plot.tsx'
  - 'Romainlg29/plotkit:packages/react/src/marks.ts'
  - 'Romainlg29/plotkit:packages/react/src/hooks.ts'
  - 'Romainlg29/plotkit:packages/react/src/Anchor.tsx'
  - 'Romainlg29/plotkit:packages/react/src/fiber/ScenePlot.tsx'
requires:
  - '@plotkit/core#views-and-data'
---

# Compose charts in React

`<PlotCanvas>` holds `<Plot>`s, which hold marks. A mark's props are the options of its class in `@plotkit/three`
(`<Line>` is `LineMark`, `<Bars>` is `BarMark`…). For large or live data, read `@plotkit/core#views-and-data`.

## Setup

```tsx
import { Area, Axis, Crosshair, Grid, Line, Plot, PlotCanvas } from '@plotkit/react'

export const Load = ({ values }: { values: Float32Array }) => (
  // It fills its parent: give it, or the parent, a height
  <PlotCanvas label="Load over a day" style={{ height: 300 }}>
    <Plot x={[0, values.length - 1]} y={[0, 100]}>
      <Grid lines="y" />
      <Area data={values} fill="var(--accent)" opacity={0.3} baseOpacity={0} />
      <Line data={values} stroke="var(--accent)" />
      <Axis edge="bottom" title="Time (s)" />
      <Axis edge="left" format={value => `${value}%`} />
      <Crosshair lines="x" />
    </Plot>
  </PlotCanvas>
)
```

Axes and text take the CSS `color` and `font-family` around the canvas, and colours can be CSS variables. Both follow a change of
class, style or `data-theme` on the page's root, so dark mode needs nothing more. It renders on a server as an empty box.

## Core patterns

### Linked charts

```tsx
import { Crosshair, Line, Plot, PlotCanvas, useAxisView, useCursor } from '@plotkit/react'

export const Linked = ({ rows }: { rows: { name: string; values: Float32Array }[] }) => {
  const x = useAxisView({ domain: [0, 1000] })
  const cursor = useCursor()

  return rows.map(({ name, values }) => (
    <PlotCanvas key={name} label={name} style={{ height: 160 }}>
      <Plot x={x} y={[0, 1]} cursor={cursor}>
        <Line data={values} />
        <Crosshair lines="x" />
      </Plot>
    </PlotCanvas>
  ))
}
```

### Tooltip

`useCursorValue` renders its component on each move: call it in a small component inside the tooltip, not in the chart.

```tsx
import { SampleSeries } from '@plotkit/core'
import { Line, Plot, PlotCanvas, Tooltip, useCursorValue } from '@plotkit/react'

const Value = ({ series }: { series: SampleSeries }) => {
  const cursor = useCursorValue()
  const index = cursor === null ? null : series.findNearest(cursor.x)

  return index === null ? null : <strong>{series.getY(index).toFixed(2)}</strong>
}

export const Chart = ({ series }: { series: SampleSeries }) => (
  <PlotCanvas>
    <Plot x={[0, 100]} y={[0, 1]}>
      <Line data={series} />
      <Tooltip className="tooltip"><Value series={series} /></Tooltip>
    </Plot>
  </PlotCanvas>
)
```

`<Anchor x={4} y={9}>` keeps any HTML at a value while the view moves.

### Live data

Keep the series outside React's state, and append to it. The chart draws; no component renders.

```tsx
import { SampleSeries } from '@plotkit/core'
import { Line, Plot, PlotCanvas, useAxisView, useInstance } from '@plotkit/react'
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
    <PlotCanvas>
      <Plot x={x} y={[-1, 1]} gestures="none"><Line data={series} /></Plot>
    </PlotCanvas>
  )
}
```

### A threshold to drag

```tsx
import { Plot, PlotCanvas, Rule } from '@plotkit/react'
import { useRef, useState } from 'react'

export const Threshold = () => {
  const [limit, setLimit] = useState(60)
  const isDragging = useRef(false)

  return (
    <PlotCanvas>
      <Plot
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
      </Plot>
    </PlotCanvas>
  )
}
```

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

The pointer moves its cursor there. Panning and zooming are for `<PlotCanvas>`: in a scene they belong to the camera.

## Common mistakes

- **No height.** `<PlotCanvas>` fills its parent; in a parent without a height it is 0 pixels tall.
- **Large arrays made in the render.** `data={rows.map(…)}` is another array each time, read again in full: memoize it. Short
  ones such as `x={[0, 10]}` are compared by value.
- **The view in state.** `x={[start, end]}` sets the whole domain. To move the view, call `view.setRange`.
- **`useAxisRange` or `useCursorValue` in the component that renders the chart.** Move them down to what shows the value.
- **Wrapping it in Fiber's `<Canvas>`.** Only `<ScenePlot>` goes there.
- **A mark added later paints on top.** Give it a `layer`.
