import { attribute, float, mix, varying, vec4 } from 'three/tsl'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { isInBox, placeInBox, projectBox } from '../nodes/spaceNodes.js'
import { shareSpaceMaterial } from './createSpaceMaterial.js'
import { DEPTH_NUDGE } from './point3DMaterial.js'
import { createStrokeNodes } from './strokeMaterial.js'

/** Lines in space, as wide near as far: the segments of a flat line, between points that were projected first. */
export const readStroke3DMaterial = shareSpaceMaterial('stroke-3d', () => {
  const { paint } = meshUniforms
  const readPlace = (name: string) => placeInBox(attribute<'vec3'>(name, 'vec3'))
  const [startPlace, endPlace] = [readPlace('pointStart'), readPlace('pointEnd')]
  const [start, end] = [projectBox(startPlace), projectBox(endPlace)]
  const [before, after] = [projectBox(readPlace('pointBefore')), projectBox(readPlace('pointAfter'))]
  const { pixels, fraction, alpha } = createStrokeNodes({
    before: before.xy.div(before.w),
    start: start.xy.div(start.w),
    end: end.xy.div(end.w),
    after: after.xy.div(after.w),
    distance: float(0),
  })

  return {
    projected: vec4(pixels, mix(start.z.div(start.w), end.z.div(end.w), fraction).add(DEPTH_NUDGE), 1),
    color: paint.rgb,
    alpha: paint.a.mul(alpha).mul(isInBox(varying(mix(startPlace, endPlace, fraction)))),
  }
})
