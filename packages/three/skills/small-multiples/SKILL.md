---
name: small-multiples
description: >
  Use when one data set should become one plot per category without React (small multiples, facets, trellis, panels), or when several plots of
  a plotkit PlotCanvas should line up in rows and columns with axes in common, such as a price over its volume.
metadata:
  purpose: 'Documents SmallMultiples, PlotGrid and TitleMark of @plotkit/three, splitBy, and frame.cell for custom marks.'
  type: framework
  framework: 'three'
  library: '@plotkit/three'
  library_version: '0.1.0-beta.2'
sources:
  - 'Romainlg29/plotkit:packages/core/src/splitBy.ts'
  - 'Romainlg29/plotkit:packages/three/src/PlotGrid.ts'
  - 'Romainlg29/plotkit:packages/three/src/SmallMultiples.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/TitleMark.ts'
requires:
  - '@plotkit/three#draw-charts'
---

# Small multiples

## A plot per category

```ts
import { AxesMark, CrosshairMark, LineMark, SmallMultiples } from '@plotkit/three'

declare const container: HTMLElement
declare const [day, load, city]: [number[], number[], string[]]
export const multiples = new SmallMultiples({
  container,
  data: { x: day, y: load },
  by: city,
  columns: 3,
  draw: (plot, { data }) => plot.add(new AxesMark({ x: 'Day', y: 'Load (kW)' }), new LineMark({ data }), new CrosshairMark()),
})

// Later: a plot by its name, the columns, and the end
multiples.plots.get('Brest')?.setOptions({ interactive: false })
multiples.grid.setOptions({ columns: 2 })
multiples.dispose()
```

`data` is lists with `by` a name per sample, or rows with `by` a field or a function: `pickColumns(data, …)` then makes the data of a mark.
`names` says which groups there are, in their order. `shared` says which axes are common: `'both'` (default), `'x'`, `'y'` or `'none'`. `title`
is false, or how the name over each plot is written. The other options are those of a `Plot` and a `PlotCanvas`.

Plots with an axis in common share its `AxisView`, so they zoom and pan together, and all share a `Cursor`. Add the same `AxesMark` to each: an
axis is written only on the outside, its title once.

For other groups, `dispose` it and make another. For new data in the same groups, keep the marks and call their `setOptions`.

## Line up any plots

```ts
import { AxisView } from '@plotkit/core'
import { AxesMark, BarMark, LineMark, Plot, type PlotCanvas, PlotGrid, TitleMark } from '@plotkit/three'

declare const canvas: PlotCanvas
declare const [prices, volumes]: [number[], number[]]
const x = new AxisView()
const grid = new PlotGrid({ rows: [3, 1], gap: 12 })
const top = new Plot({ x, region: grid.cell(0) })
const bottom = new Plot({ x, region: grid.cell(1), cursor: top.cursor })

top.add(new TitleMark({ text: 'Price and volume' }), new AxesMark({ x: 'Day', y: 'Price' }), new LineMark({ data: prices }))
bottom.add(new AxesMark({ x: 'Day', y: 'Volume' }), new BarMark({ data: volumes }))
canvas.add(top, bottom)
```

`columns` and `rows` are a number, or how large each is next to the others. Cells are numbered from the top left, row by row. The areas of a
row or a column start and end together, whatever room their axes need. A grid is for the plots of one canvas.

## In a mark of your own

`frame.cell` is null outside of a grid. In one, `frame.cell.isShared('bottom', frame.x)` says that the plot below writes the values of x
already: ask for no room in `measure` then, and draw no text.

## Split into marks instead

`splitBy` gives the groups by themselves, for a line of each in one plot:

```ts
import { pickColumns, splitBy } from '@plotkit/core'
import { type Chart, LineMark } from '@plotkit/three'

declare const chart: Chart
declare const rows: { city: string; day: number; load: number }[]
for (const { name, data } of splitBy(rows, 'city')) chart.add(new LineMark({ name, data: pickColumns(data, { x: 'day', y: 'load' }) }))
```

## Common mistakes

- **Axes on the outer plots only.** Give them to all: which are written follows from the grid.
- **Equal domains instead of one view.** `x: [0, 10]` on two plots gives two views: neither the zoom nor the axis is common. Share an `AxisView`.
- **A margin of your own.** `margin` still counts, as what the plot asks of its row and column: leave it out.
