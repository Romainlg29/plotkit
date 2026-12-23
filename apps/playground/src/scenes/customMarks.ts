// The two marks of the custom-marks skill, drawn here so that a browser check runs what it teaches
import { LineMark, Mark, type MarkOptions, type PlotFrame, ScatterMark } from '@plotkit/three'
import {
  applyFrame,
  clipToArea,
  InstanceBuffers,
  meshUniforms,
  PlotMesh,
  projectPosition,
  screenPixelSize,
  toPlotSpace,
  writeColor,
} from '@plotkit/three/nodes'
import { attribute, clamp, length, positionGeometry, varying } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'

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
