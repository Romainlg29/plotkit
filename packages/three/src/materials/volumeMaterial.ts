import { type Data3DTexture, type DataTexture, FrontSide, Vector4 } from 'three'
import {
  Break,
  clamp,
  exp,
  float,
  Fn,
  fract,
  If,
  int,
  ivec2,
  length,
  Loop,
  max,
  min,
  mix,
  positionGeometry,
  screenCoordinate,
  select,
  sign,
  dot,
  texture3D,
  textureLoad,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { Node, NodeMaterial } from 'three/webgpu'

import { meshUniforms } from '../nodes/meshUniforms.js'
import { clipToArea } from '../nodes/plotNodes.js'
import { projectBox } from '../nodes/spaceNodes.js'
import { createSpaceMaterial } from './createSpaceMaterial.js'

/** What the shader of a volume reads beside its mesh, all of it as places in the plot's box, from 0 to 1. */
interface VolumeUniforms {
  /** The corner of the part drawn with the lowest places, and how many steps a line of sight through the longest way takes. */
  readonly low: Vector4
  /** The opposite corner, and 1 to show the highest value on the way. */
  readonly high: Vector4
  /** From places to places in the texture: multiply, then add. */
  readonly scale: Vector4
  readonly offset: Vector4
  /** Where the lines of sight meet, times the fourth number, which is 0 when they run side by side. */
  readonly eye: Vector4
  /** The proportions of the box, and how much a unit of them hides. */
  readonly shape: Vector4
}

/** What a `VolumeMark` draws with: its own, as the textures are part of it. */
export interface VolumeMaterial {
  readonly material: NodeMaterial
  readonly uniforms: VolumeUniforms
}

/** What is behind this much no longer shows. */
const HIDDEN = 0.985

/**
 * A volume seen through: the mesh is the box around it, and each fragment of its near side follows the line of sight to the far one.
 * `detail`: the value of the ramp's first colour and 1 over its range, as parts of the range of the data. The ramp's alpha is how much each
 * value hides. It is drawn over what is solid behind its near side, whatever its depth inside.
 *
 * @internal
 */
export const createVolumeMaterial = (values: Data3DTexture, ramp: DataTexture): VolumeMaterial => {
  const { paint, detail } = meshUniforms
  const [low, high, scale, offset, eye, shape] = [0, 1, 2, 3, 4, 5].map(() => uniform(new Vector4())) as [
    ReturnType<typeof uniform<'vec4', Vector4>>,
    ReturnType<typeof uniform<'vec4', Vector4>>,
    ReturnType<typeof uniform<'vec4', Vector4>>,
    ReturnType<typeof uniform<'vec4', Vector4>>,
    ReturnType<typeof uniform<'vec4', Vector4>>,
    ReturnType<typeof uniform<'vec4', Vector4>>,
  ]
  const place = mix(low.xyz, high.xyz, positionGeometry)
  const projected = projectBox(place)
  const shown = varying(projected)
  const entry = varying(place)

  const readColor = (level: Node<'float'>): Node<'vec4'> => textureLoad(ramp, ivec2(int(clamp(level, 0, 1).mul(255).add(0.5)), int(0)))

  const seen = Fn(() => {
    // Away from the reader, one unit of the box's proportions long
    const sight = entry.mul(eye.w).sub(eye.xyz).toVar()
    const direction = sight.div(max(length(sight.mul(shape.xyz)), 1e-9)).toVar()
    // Never 0, to divide by it
    const steady = direction.add(sign(direction.add(1e-12)).mul(1e-7)).toVar()
    const exits = max(low.xyz.sub(entry).div(steady), high.xyz.sub(entry).div(steady)).toVar()
    const longest = min(exits.x, min(exits.y, exits.z)).toVar()
    const step = length(high.xyz.sub(low.xyz).mul(shape.xyz)).div(low.w).toVar()
    // Each pixel starts a little further than the next: steps would show as rings
    const noise = fract(float(52.982_918_9).mul(fract(dot(screenCoordinate.xy, vec2(0.067_110_56, 0.005_837_15)))))
    const away = step.mul(noise).toVar()
    const light = vec3(0).toVar()
    const covered = float(0).toVar()
    const highest = float(-1).toVar()

    Loop({ start: int(0), end: int(low.w), type: 'int', condition: '<' }, () => {
      If(away.greaterThan(longest), () => {
        Break()
      })
      const at = entry.add(direction.mul(away)).mul(scale.xyz).add(offset.xyz)
      // The second channel is 0 in a hole, which the first is multiplied by: between the two, the value stays right
      const cell = texture3D(values, at).level(int(0)).rg.toVar()
      const level = cell.x.div(max(cell.y, 1e-3)).sub(detail.x).mul(detail.y).toVar()

      If(high.w.greaterThan(0.5), () => {
        highest.assign(max(highest, select(cell.y.greaterThan(0.5), clamp(level, 0, 1), -1)))
      }).Else(() => {
        const color = readColor(level).toVar()
        const hidden = float(1).sub(exp(color.a.mul(cell.y).mul(shape.w).mul(step).negate()))
        const share = hidden.mul(covered.oneMinus()).toVar()

        light.addAssign(color.rgb.mul(share))
        covered.addAssign(share)
        If(covered.greaterThan(HIDDEN), () => {
          Break()
        })
      })
      away.addAssign(step)
    })

    const peak = readColor(highest).toVar()
    const fog = vec4(light.div(max(covered, 1e-4)), covered)

    return select(high.w.greaterThan(0.5), vec4(peak.rgb, select(highest.lessThan(0), 0, peak.a)), fog)
  })()

  const material = createSpaceMaterial('volume', { projected, color: seen.rgb, alpha: seen.a.mul(paint.a).mul(clipToArea(shown.xy.div(shown.w))) }, false)

  material.side = FrontSide

  return {
    material,
    uniforms: { low: low.value, high: high.value, scale: scale.value, offset: offset.value, eye: eye.value, shape: shape.value },
  }
}
