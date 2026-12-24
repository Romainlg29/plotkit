# @plotkit/react

Charts for React on WebGPU, with WebGL2 as the fallback: marks inside a plot, inside a canvas.

```sh
npm i @plotkit/react@beta @plotkit/three@beta @plotkit/core@beta three@0.187
```

With TypeScript, add three's types: `npm i -D @types/three@0.187`.

```tsx
import { Axis, Grid, Line, Plot, PlotCanvas } from '@plotkit/react'

export const Chart = ({ values }: { values: Float32Array }) => (
  <PlotCanvas label="Load" style={{ height: 300 }}>
    <Plot x={[0, values.length - 1]} y={[0, 100]}>
      <Grid />
      <Line data={values} stroke="#257de0" />
      <Axis edge="bottom" />
      <Axis edge="left" />
    </Plot>
  </PlotCanvas>
)
```

Every export has its documentation and an example in the types. For longer guides, read the skills this package ships:

- [Compose charts](skills/compose-charts/SKILL.md)
- [Compose 3D charts](skills/compose-3d-charts/SKILL.md)
- [Trends, vector fields and volumes](skills/compose-scientific-charts/SKILL.md)
- [Move charts to new data](skills/animate-charts/SKILL.md)
- [Small multiples and grids of plots](skills/small-multiples/SKILL.md)
- [Save charts as files](skills/export-charts/SKILL.md)

Part of [plotkit](https://github.com/Romainlg29/plotkit). MIT.
