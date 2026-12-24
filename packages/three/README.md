# @plotkit/three

Charts for three.js on WebGPU, with WebGL2 as the fallback: plots, marks and canvases as classes to compose.

```sh
npm i @plotkit/three@beta @plotkit/core@beta three@0.187
```

With TypeScript, add three's types: `npm i -D @types/three@0.187`.

```ts
import { AxisMark, GridMark, LineMark, Plot, PlotCanvas } from '@plotkit/three'

const plot = new Plot({ x: [0, 3], y: [0, 10] })

plot.add(new GridMark(), new LineMark({ data: [2, 8, 3, 9], stroke: '#257de0' }), new AxisMark({ edge: 'bottom' }), new AxisMark({ edge: 'left' }))
new PlotCanvas({ container: document.querySelector<HTMLElement>('#chart')! }).add(plot)
```

Every export has its documentation and an example in the types. For longer guides, read the skills this package ships:

- [Draw charts](skills/draw-charts/SKILL.md)
- [Draw 3D charts](skills/draw-3d-charts/SKILL.md)
- [Trends, vector fields and volumes](skills/scientific-charts/SKILL.md)
- [Move charts to new data](skills/animate-charts/SKILL.md)
- [Small multiples and grids of plots](skills/small-multiples/SKILL.md)
- [Save charts as files](skills/export-charts/SKILL.md)
- [Marks of your own](skills/custom-marks/SKILL.md)

Part of [plotkit](https://github.com/Romainlg29/plotkit). MIT.
