import type { Object3D } from 'three'

import { PlotMesh } from '../nodes/PlotMesh.js'

/**
 * Fades every mesh of a mark: `writeColor` reads it from the one number that the place of a mesh leaves free.
 * @example
 *
 * @internal
 */
export const fadeMeshes = (mark: Object3D, fading: number): void => {
  mark.traverse(object => {
    if (object instanceof PlotMesh) object.polar.setW(fading)
  })
}
