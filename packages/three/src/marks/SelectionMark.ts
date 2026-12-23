import type { AxisSelection } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { BandMark, type BandMarkOptions } from './BandMark.js'
import { CompositeMark } from './CompositeMark.js'
import { Mark, type MarkOptions } from './Mark.js'
import { StrokeMesh } from './StrokeMesh.js'

/** An outline drawn by hand, in pixels from the plot's top left: x and y of each corner. */
class OutlineMark extends Mark<MarkOptions & { corners: readonly number[]; stroke?: string | undefined }> {
  protected readonly mesh = new StrokeMesh()

  constructor() {
    super({ corners: [] })
    this.add(this.mesh)
  }

  override update(frame: PlotFrame): void {
    const { corners, stroke } = this.options
    const ends = corners.flatMap((_place, i) =>
      i % 2 === 0 ? [corners[i]!, corners[i + 1]!, corners[(i + 2) % corners.length]!, corners[(i + 3) % corners.length]!] : [],
    )

    this.mesh.drawPixelLines(ends, { width: 1.5, ...(stroke !== undefined && { stroke }) }, frame)
    // It may go around the axes too
    this.mesh.clip.set(0, 0, frame.width, frame.height)
  }

  override dispose(): void {
    super.dispose()
    this.mesh.dispose()
  }
}

/**
 * What the reader is selecting, over the data: a range, a box or an outline.
 *
 * @internal
 */
export class SelectionMark extends CompositeMark {
  protected readonly band = new BandMark({ opacity: 0.18 })
  protected readonly outline = new OutlineMark()

  constructor(options: MarkOptions) {
    super(options)
    this.compose(this.band, this.outline)
  }

  showBox({ x, y }: AxisSelection, fill?: string): void {
    this.band.setOptions({ x: x ?? undefined, y: y ?? undefined, fill } as Partial<BandMarkOptions>)
    this.band.visible = true
    this.outline.visible = false
  }

  showOutline(corners: readonly number[], stroke?: string): void {
    this.outline.setOptions({ corners, stroke })
    this.outline.visible = true
    this.band.visible = false
  }
}
