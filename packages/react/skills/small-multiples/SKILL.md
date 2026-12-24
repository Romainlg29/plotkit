---
name: small-multiples
description: >
  Use when one data set should become one chart per category in React (small multiples, facets, trellis, panels), or when several plotkit plots
  should line up in rows and columns with axes in common, such as a price over its volume.
metadata:
  purpose: 'Documents SmallMultiples, usePlotGrid and Title of @plotkit/react, and splitBy.'
  type: framework
  framework: 'react'
  library: '@plotkit/react'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/core/src/splitBy.ts'
  - 'Romainlg29/plotkit:packages/three/src/PlotGrid.ts'
  - 'Romainlg29/plotkit:packages/react/src/SmallMultiples.tsx'
  - 'Romainlg29/plotkit:packages/react/src/usePlotGrid.ts'
requires:
  - '@plotkit/react#compose-charts'
---

# Small multiples in React

## A chart per category

Give the whole data set, say what tells its groups apart, and draw one group. All of them are on one canvas.

```tsx
import { Axes, Crosshair, Line, SmallMultiples } from '@plotkit/react'

export const Loads = ({ lists }: { lists: { day: number[]; load: number[]; city: string[] } }) => (
  <SmallMultiples data={{ x: lists.day, y: lists.load }} by={lists.city} columns={3} style={{ height: 400 }}>
    {({ data }) => (
      <>
        <Axes x="Day" y="Load (kW)" />
        <Line data={data} />
        <Crosshair />
      </>
    )}
  </SmallMultiples>
)
```

`data` is lists that go together with `by` a name per sample, or rows with `by` a field or a function. Of rows, a group's `data` is
rows too: `pickColumns` makes the data of a mark from them.

```tsx
import { pickColumns } from '@plotkit/core'
import { Axes, Bars, SmallMultiples } from '@plotkit/react'

interface Sale {
  shop: string
  month: number
  amount: number
}

export const Sales = ({ sales }: { sales: Sale[] }) => (
  <SmallMultiples data={sales} by="shop" names={['Paris', 'Lyon', 'Nice']} shared="x" style={{ height: 300 }}>
    {({ name, data }) => (
      <>
        <Axes x="Month" y="Sales" />
        <Bars data={pickColumns(data, { x: 'month', y: 'amount' })} fill={name === 'Paris' ? 'tomato' : 'gray'} />
      </>
    )}
  </SmallMultiples>
)
```

| Prop | What it does |
| --- | --- |
| `columns`, `gap` | How many side by side (default: about as many as rows), and the pixels between them (16) |
| `names` | Which groups, in which order. One without data keeps its place; others are left out |
| `shared` | `'both'` (default), `'x'`, `'y'` or `'none'`: which axes are common. The others fit each its own data |
| `x`, `y` | As on `<Chart>`: a domain, names, options or a view |
| `title` | `false` for none, or how it is written: `{ align: 'center', size: 11 }` |

Shared axes are one view: a zoom, a pan and the crosshair on one plot are on all. Give every plot the same `<Axes>`: an axis is written only
on the outside, and its title once, in the middle. The other props are those of `<Plot>` and `<PlotCanvas>`.

## Line up plots of different kinds

`usePlotGrid` gives rows and columns whose areas start and end together, whatever room each axis needs. Weights make some larger.

```tsx
import { Axes, Bars, Line, Plot, PlotCanvas, Title, useAxisView, useCursor, usePlotGrid } from '@plotkit/react'

export const Prices = ({ prices, volumes }: { prices: number[]; volumes: number[] }) => {
  const x = useAxisView()
  const cursor = useCursor()
  const grid = usePlotGrid({ rows: [3, 1] })

  return (
    <PlotCanvas style={{ height: 400 }}>
      <Plot x={x} cursor={cursor} region={grid.cell(0)}>
        <Title text="Price and volume" />
        <Axes x="Day" y="Price" />
        <Line data={prices} />
      </Plot>
      <Plot x={x} cursor={cursor} region={grid.cell(1)}>
        <Axes x="Day" y={{ title: 'Volume', ticks: 2 }} />
        <Bars data={volumes} />
      </Plot>
    </PlotCanvas>
  )
}
```

Cells are numbered from the top left, row by row. Plots that do not share a view each write their own axis.

## Common mistakes

- **`by` or `data` made in the render.** The data is split and read again each time: keep them outside, or memoize them. A field name is
  fine, and lists stay as they were split; `pickColumns` in the children makes new lists whenever the parent renders.
- **Axes on the outer plots only.** Give them to all: which are written follows from the grid.
- **A `<Chart>` per category.** It works, and is right when each has its own place on the page; the areas then do not line up.
- **Too many.** Below about 100 pixels a side, values are hard to read: fewer `columns` and a higher canvas, or fewer `names`.
