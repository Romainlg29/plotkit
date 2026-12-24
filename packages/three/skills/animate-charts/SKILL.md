---
name: animate-charts
description: >
  Use when a plotkit chart made with the three.js classes should move between states: animated transitions after setOptions with new data,
  bars that change places, a chart that grows in, a view or a 3D angle that glides, or a mark of your own that moves.
metadata:
  purpose: 'Documents the transition option of marks and views in @plotkit/three, the Transition class, and movingOptions for custom marks.'
  type: framework
  framework: 'three'
  library: '@plotkit/three'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/core/src/Transition.ts'
  - 'Romainlg29/plotkit:packages/core/src/AxisView.ts'
  - 'Romainlg29/plotkit:packages/core/src/OrbitView.ts'
  - 'Romainlg29/plotkit:packages/three/src/transitions/OptionMotion.ts'
  - 'Romainlg29/plotkit:packages/three/src/transitions/mixes.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/Mark.ts'
requires:
  - '@plotkit/three#draw-charts'
---

# Animate charts

## When the data changes

`transition` is an option of the mark. `setOptions` then moves it from what it draws to the new data, and automatic axes with it.

```ts
import { AxesMark, BarMark, Chart } from '@plotkit/three'

const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')! })
const bars = new BarMark({ data: [3, 8, 5], transition: { seconds: 0.6, appear: true } })

chart.add(new AxesMark(), bars)
bars.setOptions({ data: [6, 2, 9] })
```

- `true` takes 0.4 seconds. `easing` is `'ease-in-out'` (the default), `'ease-out'`, `'linear'` or a function from 0 to 1.
- `keys` say what each sample is, in the order of the data, so that it is followed to another place: pass new ones with the new data,
  `setOptions({ data, transition: { keys } })`. `'x'` tells samples by their own x, for a window of time that moves on.
- `appear` grows bars, areas, slices and gauges from their base when the mark is first shown.
- Lines, areas, bars, points, slices, gauges, funnels, waterfalls, candles, error bars, box plots, segments, labels, rules, bands, grids of
  one size and the 3D marks move. Colours, streams and more than 100,000 samples change at once.

## When a view is told where to go

```ts
import { AxisView, OrbitView } from '@plotkit/core'

const x = new AxisView({ domain: [0, 100], transition: true })

x.setRange(20, 40)
x.reset()
x.setRange(0, 50, false) // at once

const orbit = new OrbitView({ transition: { seconds: 1 } })

orbit.turnTo(90, 30)
```

`setDomain`, `setRange`, `reset` and `turnTo` glide, and so do keys, `DoubleClickReset` and `DragZoom`. `panBy`, `zoomBy` and `turnBy`, which follow
the hand, take a transition as their last argument.

## Anything else

`Transition` calls a function at each frame, with 0 to 1, on the same frame as the charts of the page draw.

```ts
import { Transition } from '@plotkit/core'
import type { ScatterMark } from '@plotkit/three'

export const fadeIn = (mark: ScatterMark) => new Transition(progress => mark.setOptions({ opacity: progress })).run({ seconds: 0.3 })
```

A reader whose system asks for less motion sees every change at once, here too.

## A mark of your own

Say which options move, and what each holds. The mark is then given options that lie between, and needs nothing else.

```ts
import { CompositeMark, type MarkOptions, type MovingMarkOptions, type MovingNames, ScatterMark, SegmentMark } from '@plotkit/three'

interface LollipopOptions extends MarkOptions, MovingMarkOptions {
  data: { x: readonly number[]; y: readonly number[] }
}

export class LollipopMark extends CompositeMark<LollipopOptions> {
  protected readonly stems = new SegmentMark({ data: { x: [], y: [] } })
  protected readonly heads = new ScatterMark({ data: [], radius: 6 })

  constructor(options: LollipopOptions) {
    super(options)
    this.compose(this.stems, this.heads)
  }

  protected override get movingOptions(): MovingNames<LollipopOptions> {
    return { data: 'samples' }
  }

  protected override optionsChanged(): void {
    const { data } = this.options

    this.stems.setOptions({ data: { x: data.x, y: data.x.map(() => 0), toY: data.y } })
    this.heads.setOptions({ data })
  }
}
```

- `'samples'` is any `SampleData`, `'points'` the same in space, `'numbers'` a number or a list, `'columns'` an object of lists, `'grid'` a
  `GridData`, `'places'` a list of objects with an x and a y. A function `(from, to, context) => progress => value` moves anything else.
- `readEntry(name)` says what new values grow from; null, the default, shows them at once.
- Read `wantedOptions` for texts: numbers written while they move flicker.
