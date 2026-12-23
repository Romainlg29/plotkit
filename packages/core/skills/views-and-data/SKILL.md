---
name: views-and-data
description: >
  Use when giving data to a plotkit chart or controlling what part of it shows: large arrays, evenly spaced samples, a live
  stream at thousands of samples a second, gaps, heatmap grids and rows that scroll, linear, logarithmic and time axes,
  zoom limits, following the newest data, charts that pan and zoom together, a shared cursor, or colour ramps.
metadata:
  purpose: 'Documents @plotkit/core: SampleSeries, GridData, AxisView, scales, Cursor and colour ramps.'
  type: core
  library: '@plotkit/core'
  library_version: '0.0.0'
sources:
  - 'Romainlg29/plotkit:packages/core/src/SampleSeries.ts'
  - 'Romainlg29/plotkit:packages/core/src/toSampleSeries.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/ScatterMark.ts'
  - 'Romainlg29/plotkit:packages/core/src/GridData.ts'
  - 'Romainlg29/plotkit:packages/core/src/AxisView.ts'
  - 'Romainlg29/plotkit:packages/core/src/Cursor.ts'
  - 'Romainlg29/plotkit:packages/core/src/scale.ts'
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

Arrays are compared by identity. After changing one in place, call `series.touch()`, or pass a new array.

### Live data

Give a `capacity` and append: the oldest samples make room for the newest, and every mark that draws the series updates in the
next frame. Append as often as you like; do not put samples in React state.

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
  thousand, use a `radius` of 1 or less, or a line. `sizes` and `fills` are sent whole on every append, so leave them out.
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

## Views

An `AxisView` is the part of an axis on screen. Give the same one to several plots and they move together.

```ts
import { AxisView, createTimeScale, logarithmicScale } from '@plotkit/core'

export const day = new AxisView({ domain: [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)], scale: createTimeScale('utc') })
export const power = new AxisView({ domain: [1, 1e6], scale: logarithmicScale, maximumZoom: 1000 })

day.setRange(Date.UTC(2026, 0, 1, 8), Date.UTC(2026, 0, 1, 12))
day.reset()
```

- `domain` is all of the data, and what `reset()` shows. `setDomain` keeps the reader's zoom.
- `clamp: true` (the default) keeps the view inside the domain. Set it to false to follow live data.
- `[360, 0]` as a domain draws the axis the other way round.
- `subscribe` and `getVersion` fit `useSyncExternalStore`.

A `Cursor` is the value a reader points at. Plots that share one show it together.

## Common mistakes

- **Making a new series or array on every update.** The chart then reads all of it again. Keep one `SampleSeries` and append.
- **Reducing the data first.** Do not average or skip samples before drawing: a line already draws the extremes of each pixel,
  and averaging hides spikes.
- **A logarithmic domain that starts at 0.** Zero has no place on it: start at the smallest value to show.
- **Synchronising two views with listeners.** Share one view.
