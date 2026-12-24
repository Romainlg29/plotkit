---
name: custom-marks
description: >
  Use when a plotkit chart needs something its marks do not draw: lollipops, violins, arrows, flags, a custom shader on data,
  or a mark built from others. Covers CompositeMark, extending Mark, automatic axes, PlotMesh, InstanceBuffers and the TSL
  nodes that place, clip and smooth shapes.
metadata:
  purpose: 'Documents how to extend Mark and CompositeMark from @plotkit/three and the parts in @plotkit/three/nodes.'
  type: framework
  framework: 'three'
  library: '@plotkit/three'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/three/src/marks/Mark.ts'
  - 'Romainlg29/plotkit:packages/three/src/marks/CompositeMark.ts'
  - 'Romainlg29/plotkit:packages/three/src/nodes/PlotMesh.ts'
  - 'Romainlg29/plotkit:packages/three/src/nodes/plotNodes.ts'
  - 'Romainlg29/plotkit:packages/three/src/nodes/InstanceBuffers.ts'
  - 'Romainlg29/plotkit:packages/three/src/materials/pointMaterial.ts'
requires:
  - '@plotkit/three#draw-charts'
---

# Marks of your own

First check that the marks there are do not already draw it: `ErrorBarMark`, `BoxPlotMark` and `CandlestickMark` exist, a
`SegmentMark` draws any number of separate lines, and `BarMark` with a `base` per bar any number of boxes.

## A mark made of others

`CompositeMark` places, draws and disposes its parts. Make them once, and pass new options on in `optionsChanged`.

```ts
import { CompositeMark, type MarkOptions, ScatterMark, SegmentMark } from '@plotkit/three'

interface LollipopOptions extends MarkOptions {
  x: readonly number[]
  y: readonly number[]
  color: string
}

export class LollipopMark extends CompositeMark<LollipopOptions> {
  protected readonly stems = new SegmentMark({ data: { x: [], y: [] } })
  protected readonly heads = new ScatterMark({ data: [], radius: 6 })

  constructor(options: LollipopOptions) {
    super(options)
    this.compose(this.stems, this.heads)
  }

  protected override optionsChanged(): void {
    const { x, y, color } = this.options

    this.stems.setOptions({ data: { x, y: x.map(() => 0), toY: y }, stroke: color })
    this.heads.setOptions({ data: { x, y }, fill: color })
  }
}
```

To move it to new data over a moment, name the options that move in `movingOptions`: see `animate-charts`. Made of 3D marks, it draws in a `Plot3D`: see `draw-3d-charts`. In React, `createMarkComponent('Lollipop', options => new LollipopMark(options))` from `@plotkit/react` makes it a component.

## Automatic axes

A plot without `x` or `y` fits what its marks draw. A composite asks its parts. Another mark says it itself: override `readExtent()`
to return `{ x: [low, high], y: [low, high] }`, or leave it out for a mark that should not count, such as a limit.

## Reading it with keys

`KeyRead` reads a composite as the first of its parts that can be read. Another mark says what it has in `readParts()`:

```ts
import { Mark, type MarkOptions, type ReadableParts } from '@plotkit/three'

export class Stations extends Mark<MarkOptions & { data: { x: number; y: number; city: string; people: number }[] }> {
  override readParts(): ReadableParts {
    const { data } = this.options

    return {
      first: 0,
      end: data.length,
      // Where the cursor goes, and what is said there. Null for one with nothing to say
      readPart: index => {
        const { x, y, city, people } = data[index]!

        return { x, y, name: city, values: [{ value: people }] }
      },
    }
  }

  override update(): void {}
}
```

Without `name` and `values`, it says `x` and `y` as the axes write them. Add `findNearest(x)` when the parts are in order along x: reading
then starts at what is on screen.

## A mark with its own shader

A `PlotMesh` draws instances that `InstanceBuffers` hold. `applyFrame` points it at the view, so that a pan writes no data.

```ts
import { Mark, type MarkOptions, type PlotFrame } from '@plotkit/three'
import { applyFrame, clipToArea, InstanceBuffers, meshUniforms, PlotMesh, projectPosition, screenPixelSize, toPlotSpace, writeColor } from '@plotkit/three/nodes'
import { attribute, clamp, length, positionGeometry, varying } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'

const createRingMaterial = (): NodeMaterial => {
  const { paint, style } = meshUniforms
  const offset = positionGeometry.xy.mul(style.x.add(2))
  const pixels = projectPosition(attribute<'vec2'>('center', 'vec2')).add(offset)
  const point = varying(pixels)
  const distance = length(varying(offset)).sub(style.x).abs()
  const coverage = clamp(style.y.sub(distance).div(screenPixelSize(point)).add(0.5), 0, 1)
  const material = new NodeMaterial()

  material.positionNode = toPlotSpace(pixels)
  material.fragmentNode = writeColor(paint.rgb, paint.a.mul(coverage).mul(clipToArea(point)))
  material.transparent = true
  material.depthWrite = false

  return material
}

// One for every mark of the kind, so one pipeline
let shared: NodeMaterial | null = null

export class RingMark extends Mark<MarkOptions & { centers: readonly number[]; radius: number; color: string }> {
  protected readonly buffers = new InstanceBuffers([{ name: 'center', kind: 'vec2' }])
  protected readonly mesh = new PlotMesh(this.buffers.geometry, (shared ??= createRingMaterial()))
  protected isWritten = false

  override update(frame: PlotFrame): void {
    const { centers, radius, color } = this.options

    if (this.mesh.parent === null) this.add(this.mesh)

    if (!this.isWritten) {
      this.buffers.reserve(centers.length / 2)
      this.mesh.geometry = this.buffers.geometry
      this.buffers.floats('center').set(centers)
      this.buffers.commit(centers.length / 2)
      this.isWritten = true
    }

    this.mesh.paint.set(...frame.readColor(color))
    this.mesh.style.set(radius, 1, 0, 0)
    applyFrame(this.mesh, frame)
  }

  override dispose(): void {
    super.dispose()
    this.buffers.dispose()
  }

  protected override optionsChanged(): void {
    this.isWritten = false
  }
}
```

- Positions are on the scale's straight line: for a logarithmic or time view, write `frame.x.scale.forward(value)`.
- They are 32-bit. For dates or a deep zoom, write `position - origin` and pass `originX` to `applyFrame`.
- Follow data that changes by returning it from `listSources()`.

## Common mistakes

- **A material per mark.** Each compiles again. Share one and put what differs in `paint`, `style` and `detail`.
- **Writing instances in every `update`.** It runs on each frame of a pan: write only when the data or the options changed.
- **Clipping with a scissor or planes.** Multiply alpha by `clipToArea`: it also follows a polar plot.
- **`meshUniforms` numbers left from another use.** Set all of `style` and `detail` that the shader reads.
