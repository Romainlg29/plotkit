---
name: compose-scientific-charts
description: >
  Use when building scientific charts in a React app with plotkit: trend lines and regressions with confidence bands, vector fields and
  arrows, streamlines of a flow or wind, isosurfaces, volumes from scans or simulations, or arrows in 3D space.
metadata:
  purpose: 'Documents the scientific marks of @plotkit/react: Trend, Vectors, Streamlines, Vectors3D, Isosurfaces and Volume.'
  type: framework
  framework: 'react'
  library: '@plotkit/react'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/react/src/marks.ts'
  - 'Romainlg29/plotkit:packages/react/src/marks3D.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/arrowOptions.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/IsosurfaceMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks3d/VolumeMark.ts'
  - 'Romainlg29/plotkit:packages/core/src/trend.ts'
  - 'Romainlg29/plotkit:packages/core/src/vectorField.ts'
  - 'Romainlg29/plotkit:packages/core/src/VolumeData.ts'
requires:
  - '@plotkit/react#compose-charts'
---

# Compose scientific charts in React

These are marks like any other: put them in a `<Chart>` or a `<Chart3D>`, beside axes, scatters and tooltips.

## Setup

```tsx
import { Axes, Chart, Scatter, Trend } from '@plotkit/react'

export const Dose = ({ samples }: { samples: { x: Float64Array; y: Float64Array } }) => (
  <Chart label="Response to a dose" style={{ height: 320 }}>
    <Axes x="Dose (mg)" y="Response" />
    <Scatter data={samples} fill="#257de0" opacity={0.5} />
    <Trend data={samples} stroke="#f47230" confidence={0.95} />
  </Chart>
)
```

| Component | In | Draws |
| --- | --- | --- |
| `<Trend>` | `<Chart>` | A line, curve or local trend through samples, with `confidence` a shade |
| `<Vectors>` | `<Chart>` | An arrow per point |
| `<Streamlines>` | `<Chart>` | Lines that follow a field |
| `<Vectors3D>` | `<Chart3D>` | A lit arrow per point of space |
| `<Isosurfaces>` | `<Chart3D>` | Surfaces where a volume has given values |
| `<Volume>` | `<Chart3D>` | A volume as a fog, or its highest values |

## Core patterns

### Trends

`method` is `'linear'` (the default), `'polynomial'` with a `degree`, `'exponential'`, `'logarithmic'`, `'power'`, or `'local'` with a `span`:
a smooth line through what is near each place. `xRange` draws it past the samples. For its formula, fit it yourself:

```tsx
import { fitTrend } from '@plotkit/core'

export const Quality = ({ samples }: { samples: { x: Float64Array; y: Float64Array } }) => {
  // None through a single sample
  const trend = fitTrend(samples)

  return trend === null ? null : (
    <p>
      {trend.coefficients[1]?.toFixed(2)} more per mg, R² = {trend.rSquared.toFixed(3)}
    </p>
  )
}
```

### Arrows

Make the data once, outside the component or in a `useMemo`:

```tsx
import { sampleVectorField, viridis } from '@plotkit/core'
import { Axes, Chart, Vectors } from '@plotkit/react'

const area = { xRange: [-3, 3], yRange: [-2, 2], columns: 24, rows: 16 } as const
const wind = sampleVectorField((x, y) => [-y, x], area)

export const Wind = () => (
  <Chart label="Wind" aspect={1} style={{ height: 320 }}>
    <Axes />
    <Vectors data={wind} ramp={viridis} pivot="middle" />
  </Chart>
)
```

Measured points work as `{ x, y, alongX, alongY }`. The longest arrow is `length` pixels long, and stands for `fullMagnitude`. `lengths="equal"`
leaves the strength to the `ramp`. `<Vectors3D>` takes the same props, with `z` and `alongZ` in its data (`sampleVectorField3D`).

### A flow that moves

Lines are traced when the field or the area changes, so give `field` a function that stays the same. `dashOffset` moves dashes along
them for nothing; set it on the mark, not in state:

```tsx
import { Chart, Streamlines, useAnimationFrame } from '@plotkit/react'
import type { StreamlineMark } from '@plotkit/three'
import { useRef } from 'react'

const readFlow = (x: number, y: number) => [1, Math.sin(x + y)] as const

const Flow = () => {
  const mark = useRef<StreamlineMark>(null)
  const change = useRef({ dashOffset: 0 })

  useAnimationFrame(seconds => {
    change.current.dashOffset = -40 * seconds
    mark.current?.setOptions(change.current)
  })

  return <Streamlines ref={mark} field={readFlow} xRange={[0, 9]} yRange={[0, 5]} dash={[14, 6]} arrows={false} />
}

export const River = () => (
  <Chart label="A river" style={{ height: 320 }}>
    <Flow />
  </Chart>
)
```

A field may also be two `GridData`, `{ alongX, alongY }`, as a simulation gives them.

### Volumes and the surfaces inside them

A `VolumeData` holds `columns` (x), `rows` (y) and `layers` (z) of values. Say where it lies with `xRange`, `yRange` and `zRange`:

```tsx
import { inferno, VolumeData } from '@plotkit/core'
import { Axes3D, Chart3D, Isosurfaces, useInstance, Volume } from '@plotkit/react'

const area = { xRange: [0, 180], yRange: [0, 180], zRange: [0, 120] } as const

export const Scan = ({ values, bone }: { values: Float32Array; bone: number }) => {
  const data = useInstance(() => new VolumeData({ columns: 180, rows: 180, layers: 120, values }), [values])

  return (
    <Chart3D label="A scan" proportions={[1, 1, 0.67]} style={{ height: 480 }}>
      <Axes3D x="mm" />
      <Isosurfaces data={data} {...area} levels={[bone]} fill="#e8dcc8" />
      <Volume data={data} {...area} ramp={inferno} opacities={[0, 0, 0.3, 1]} />
    </Chart3D>
  )
}
```

- `levels` may follow a slider. One that is see-through takes `opacity`, per level if you like: `levels={[0.2, 0.6]} opacity={[0.3, 1]}`.
- `opacities` is how much each value hides, at even steps from the lowest to the highest. `density` is how thick the fog is.
- `mode="maximum"` shows the highest value on each line of sight, as for vessels in a scan.
- For a cut through it, give `data.slice('z', 40)` to a `<Surface flatAt={…}>` or a `<Heatmap>`.

## Common mistakes

- **Data made in the render.** A new object is traced or uploaded again. Make it once.
- **Points inside a `<Volume>`.** They look as if they were behind it. Use `<Isosurfaces>` when things must hide each other.
- **A volume over the whole page on a phone.** Its cost is that of the pixels it covers: lower `steps`, or make it smaller.
- **Logarithmic axes under a volume.** Its places are evenly spaced: use linear ones.

## Completion

- [ ] Fields, volumes and data are made once
- [ ] Axes have titles with their units, and a `<ColorBar>` or the text says what colours stand for
