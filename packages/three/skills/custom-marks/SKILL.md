---
name: custom-marks
description: >
  Use when a plotkit chart needs something its marks do not draw: error bars, candlesticks, box plots, arrows, a custom
  shader on data, or a mark built from others. Covers extending Mark, composing marks, PlotMesh, InstanceBuffers and the TSL
  nodes that place, clip and smooth shapes.
metadata:
  purpose: 'Documents how to extend Mark from @plotkit/three and the parts in @plotkit/three/nodes.'
  type: framework
  framework: 'three'
  library: '@plotkit/three'
  library_version: '0.0.0'
sources:
  - 'Romainlg29/plotkit:packages/three/src/marks/Mark.ts'
  - 'Romainlg29/plotkit:packages/three/src/nodes/PlotMesh.ts'
  - 'Romainlg29/plotkit:packages/three/src/nodes/plotNodes.ts'
  - 'Romainlg29/plotkit:packages/three/src/nodes/InstanceBuffers.ts'
  - 'Romainlg29/plotkit:packages/three/src/materials/pointMaterial.ts'
requires:
  - '@plotkit/three#draw-charts'
---

# Marks of your own

First check that two marks together do not already draw it: a `LineMark` with NaN between pieces draws any number of separate
lines, which covers error bars, whiskers and arrows.

## A mark made of others

```ts
import { LineMark, Mark, type MarkOptions, type PlotFrame, ScatterMark } from '@plotkit/three'

interface LollipopOptions extends MarkOptions {
  x: readonly number[]
  y: readonly number[]
  color: string
}

export class LollipopMark extends Mark<LollipopOptions> {
  protected readonly stems: LineMark
  protected readonly heads: ScatterMark

  constructor(options: LollipopOptions) {
    super(options)
    this.stems = new LineMark({ data: [] })
    this.heads = new ScatterMark({ data: [], radius: 4 })
    this.add(this.stems, this.heads)
    this.optionsChanged()
  }

  override update(frame: PlotFrame): void {
    this.stems.update(frame)
    this.heads.update(frame)
  }

  override dispose(): void {
    super.dispose()
    this.stems.dispose()
    this.heads.dispose()
  }

  protected override optionsChanged(): void {
    const { x, y, color } = this.options
    // A NaN ends each stem
    const stems = { x: x.flatMap(value => [value, value, value]), y: y.flatMap(value => [0, value, Number.NaN]) }

    this.stems.setOptions({ data: stems, stroke: color })
    this.heads.setOptions({ data: { x, y }, fill: color })
  }
}
```

In React, `createMarkComponent('Lollipop', options => new LollipopMark(options))` from `@plotkit/react` makes it a component.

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
