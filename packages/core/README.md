# @plotkit/core

Scales, views, data and interactions for GPU charts, with no renderer and no framework. [`@plotkit/three`](https://www.npmjs.com/package/@plotkit/three) and [`@plotkit/react`](https://www.npmjs.com/package/@plotkit/react) draw with it.

```sh
npm i @plotkit/core@beta
```

```ts
import { AxisView, SampleSeries } from '@plotkit/core'

// A minute at 1 kHz: old samples make room for new ones
const signal = new SampleSeries({ capacity: 60_000 })
const time = new AxisView({ domain: [0, 60] })

signal.append(0.001, 0.2)
time.setRange(10, 20)
```

Every export has its documentation and an example in the types. For longer guides, read the skills this package ships:

- [Views and data](skills/views-and-data/SKILL.md)

Part of [plotkit](https://github.com/Romainlg29/plotkit). MIT.
