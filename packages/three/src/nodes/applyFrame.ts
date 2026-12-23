import type { AxisView } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import type { PlotMesh } from './PlotMesh.js'

/** What `applyFrame` places a mesh with: its views when they are not the plot's own, and what its positions are less. */
export interface MeshPlacement {
  x?: AxisView | undefined
  y?: AxisView | undefined
  originX?: number
  originY?: number
}

/**
 * Points a mesh's shader at the plot's current views and area. Call it in a mark's `update`, whatever moved: it writes
 * sixteen numbers.
 *
 * @example
 * ```ts
 * import { Mark, type PlotFrame } from '@plotkit/three'
 * import { applyFrame, PlotMesh } from '@plotkit/three/nodes'
 * class CustomMark extends Mark {
 *   protected mesh: PlotMesh | null = null
 *   override update(frame: PlotFrame): void {
 *     if (this.mesh !== null) applyFrame(this.mesh, frame, { originX: 10 })
 *   }
 * }
 * ```
 */
export const applyFrame = (mesh: PlotMesh, frame: PlotFrame, { x = frame.x, y = frame.y, originX = 0, originY = 0 }: MeshPlacement = {}): void => {
  const spanX = x.endPosition - x.startPosition
  const spanY = y.endPosition - y.startPosition
  const { polar } = frame

  applySurface(mesh, frame)
  if (polar === null) {
    const scaleX = (frame.right - frame.left) / spanX
    const scaleY = (frame.top - frame.bottom) / spanY

    mesh.projection.set(scaleX, frame.left + (originX - x.startPosition) * scaleX, scaleY, frame.bottom + (originY - y.startPosition) * scaleY)

    return
  }

  const turn = polar.sweepRadians / spanX
  const outwards = (polar.outerRadius - polar.innerRadius) / spanY

  mesh.projection.set(turn, polar.startRadians + (originX - x.startPosition) * turn, outwards, polar.innerRadius + (originY - y.startPosition) * outwards)
  mesh.polar.set(polar.centerX, polar.centerY, 1, 0)
}

/**
 * The same for a mesh whose positions are already pixels from the plot's top left, such as an axis or a label.
 *
 * @example
 * ```ts
 * import type { PlotFrame } from '@plotkit/three'
 * import { applyPixelFrame, type PlotMesh } from '@plotkit/three/nodes'
 * const place = (mesh: PlotMesh, frame: PlotFrame) => applyPixelFrame(mesh, frame)
 * ```
 */
export const applyPixelFrame = (mesh: PlotMesh, frame: PlotFrame): void => {
  applySurface(mesh, frame)
  mesh.projection.set(1, 0, 1, 0)
}

const applySurface = (mesh: PlotMesh, frame: PlotFrame): void => {
  const { polar } = frame

  mesh.polar.set(0, 0, 0, 0)
  // Half a pixel more, so that a line along the edge keeps its outer half
  mesh.clip.set(frame.left - 0.5, frame.top - 0.5, frame.right + 0.5, frame.bottom + 0.5)
  mesh.surface.set(frame.height, frame.linearOutput ? 1 : 0, polar?.innerRadius ?? 0, polar?.outerRadius ?? 0)
}
