---
name: animate-charts
description: >
  Use when a plotkit chart in React should move between states: animated transitions when data changes, bars that change places in a ranking
  (bar chart race), a chart that grows in when first shown, or a zoom, reset, domain or 3D angle that glides instead of jumping.
metadata:
  purpose: 'Documents the transition option of marks and views in @plotkit/react, and reduced motion.'
  type: framework
  framework: 'react'
  library: '@plotkit/react'
  library_version: '0.1.0-beta.2'
sources:
  - 'Romainlg29/plotkit:packages/core/src/Transition.ts'
  - 'Romainlg29/plotkit:packages/core/src/AxisView.ts'
  - 'Romainlg29/plotkit:packages/three/src/transitions/OptionMotion.ts'
  - 'Romainlg29/plotkit:packages/react/src/hooks.ts'
requires:
  - '@plotkit/react#compose-charts'
---

# Animate charts in React

Nothing moves unless you ask. Two things can: a mark, when its data changes, and a view, when it is told where to go.

## When the data changes

Add `transition` to the mark, and give it new data as ever. Automatic axes go along at the same pace.

```tsx
import { Axes, Bars, Chart } from '@plotkit/react'

export const Load = ({ values }: { values: number[] }) => (
  <Chart x={['Mon', 'Tue', 'Wed']} style={{ height: 300 }}>
    <Axes y="Load (kW)" />
    <Bars data={values} transition />
  </Chart>
)
```

`true` takes 0.4 seconds. `transition={{ seconds: 0.8, easing: 'ease-out' }}` says otherwise: `'ease-in-out'` (the default), `'ease-out'`,
`'linear'` or a function from 0 to 1. Data that changes again on the way sets off from where the mark is. A render with equal data does
not start over.

| What moves | Marks |
| --- | --- |
| Samples | `Line`, `Area`, `Bars`, `Scatter` (and `sizes`, `values`, `radius`), `Polygon`, `Scatter3D`, `Line3D`, `Bars3D`, `Trend` |
| Values | `Pie`, `Gauge`, `Funnel`, `Waterfall`, `Rule`, `Band` |
| Lists that go together | `Candlesticks`, `ErrorBars`, `Segments`, `BoxPlot`, `Vectors`, `Vectors3D` |
| Places of texts | `Labels`, `Labels3D` |
| Grids of the same size | `Heatmap`, `Contours`, `Surface` |

Colours, names and other options change at once. So do streams, which move by themselves, and more than 100,000 samples.

## Follow each bar to its new place

A sample is told by its number, so in a new order every bar would change its height where it is. `keys` say what each one is, in the
order of the data. Give the labels the same.

```tsx
import { Bars, Chart, Labels } from '@plotkit/react'

interface City { name: string; value: number }

export const Ranking = ({ cities }: { cities: City[] }) => {
  const transition = { seconds: 0.8, keys: cities.map(city => city.name) }

  return (
    <Chart x={[0, 100]} y={[-0.5, cities.length - 0.5]} interactive={false}>
      <Bars data={cities.map(city => city.value)} direction="across" transition={transition} />
      <Labels
        labels={cities.map(({ name, value }, i) => ({ text: name, x: value, y: i, offset: [8, 0] }))}
        align="left"
        transition={transition}
      />
    </Chart>
  )
}
```

For a window of time that moves on, `keys: 'x'` keeps each sample at its own time: without it, a line would wobble as it slides.

New bars, areas and slices grow from their base; new points and samples of a line are there at once, and those that go, go at once.
`transition={{ appear: true }}` also grows them when the chart is first shown.

## When the view is told where to go

`transition` on an axis makes it glide to a new domain, to `setRange`, and back after a reset, and lets keys glide. The drag and the wheel
follow the hand, always.

```tsx
import { Chart, Line, useAxisView } from '@plotkit/react'

export const Recent = ({ data }: { data: number[] }) => {
  const x = useAxisView({ domain: [0, data.length - 1], transition: true })

  return (
    <>
      <button onClick={() => x.setRange(data.length - 60, data.length - 1)}>Last hour</button>
      <button onClick={() => x.reset()}>All</button>
      <Chart x={x} style={{ height: 300 }}><Line data={data} /></Chart>
    </>
  )
}
```

Without a view of your own: `<Chart x={{ domain, transition: true }}>`. In 3D, `useOrbitView({ transition: true })` glides with `turnTo`,
`reset` and keys. Every method takes a transition as its last argument: `x.setRange(0, 60, false)` jumps, `x.zoomBy(2, 0.5, true)` glides.

## Less motion

A reader whose system asks for less motion sees every change at once. You have nothing to do. `Transition` from `@plotkit/core`, for what
has no `transition` option, does the same.

## Common mistakes

- **`transition` on a view that you move at each frame.** It would lag behind: pass `false` to that `setRange`.
- **`keys` in the old order.** They go with the data: work out both from the same list.
- **Names on the axis of a ranking.** Ticks stand still while bars pass each other: write the names with `<Labels>`.
