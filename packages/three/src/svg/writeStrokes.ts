import { Vector4 } from 'three'

import type { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotMesh3D } from '../nodes/PlotMesh3D.js'
import { countInstances, projectPoint, readFloats, type SvgWriter } from './meshNumbers.js'
import { writeElement, writePaint, writePath, writePoint } from './svgText.js'

/** A path has many pieces for the price of a few symbols. */
const PIECES_PER_SHAPE = 5

/** Whether two arrays have the same two numbers at two places. */
const isSame = (first: Float32Array, at: number, second: Float32Array, other: number): boolean =>
  first[at] === second[other] && first[at + 1] === second[other + 1]

const readStyle = ({ paint, style }: PlotMesh, hasDashes: boolean): Record<string, string | number | undefined> => ({
  ...writePaint('stroke', [paint.x, paint.y, paint.z, paint.w]),
  'stroke-width': style.x * 2,
  // A dash ends square, and a round end would reach into its gap
  'stroke-linecap': style.y > 0.5 || hasDashes ? undefined : 'round',
  'stroke-linejoin': 'round',
  'stroke-dasharray': hasDashes ? `${style.z} ${style.w}` : undefined,
})

/**
 * Lines, from segments that know the points around them: those that follow each other make one path, with whole joints.
 *
 * @internal
 */
export const writeStrokes: SvgWriter = (mesh, { maximumShapes }) => {
  const count = countInstances(mesh)
  const [starts, ends, distances] = [readFloats(mesh, 'segmentStart'), readFloats(mesh, 'segmentEnd'), readFloats(mesh, 'segmentDistance')]
  const paths: { path: string; distance: number }[] = []
  let first = 0

  if (count > maximumShapes * PIECES_PER_SHAPE) return null

  for (let i = 0; i < count; i++) {
    const at = i * 4
    const hasBefore = !isSame(starts, at, starts, at + 2)

    if (i === 0 || !hasBefore || !isSame(ends, at - 4, starts, at + 2)) {
      first = at
      paths.push({ path: `M${writePoint(...projectPoint(mesh, starts[at + 2]!, starts[at + 3]!))}`, distance: distances[i]! })
    }

    const isClosing = i * 4 !== first && !isSame(starts, first, starts, first + 2) && isSame(ends, at, starts, first + 2)

    paths.at(-1)!.path += isClosing ? 'Z' : `L${writePoint(...projectPoint(mesh, ends[at]!, ends[at + 1]!))}`
  }

  const hasDashes = mesh.style.w > 0
  const style = readStyle(mesh, hasDashes)
  const content = hasDashes
    ? paths.map(({ path, distance }) => writePath(path, { 'stroke-dashoffset': distance + mesh.detail.x })).join('')
    : writePath(paths.map(({ path }) => path).join(''))

  return paths.length === 0 ? '' : writeElement('g', { fill: 'none', ...style }, content)
}

/**
 * Lines of a 3D plot that nothing can be behind: those on its walls.
 *
 * @internal
 */
export const writeWallLines: SvgWriter = mesh => {
  const { toPixels, boxScale, boxOffset } = mesh as PlotMesh3D
  const place = new Vector4()
  const project = (list: Float32Array, at: number): string => {
    place
      .set(list[at]! * boxScale.x + boxOffset.x, list[at + 1]! * boxScale.y + boxOffset.y, list[at + 2]! * boxScale.z + boxOffset.z, 1)
      .applyMatrix4(toPixels)

    return writePoint(place.x / place.w, place.y / place.w)
  }
  const [starts, ends] = [readFloats(mesh, 'pointStart'), readFloats(mesh, 'pointEnd')]
  const lines = Array.from({ length: countInstances(mesh) }, (_empty, i) => `M${project(starts, i * 3)}L${project(ends, i * 3)}`)

  return lines.length === 0 ? '' : writePath(lines.join(''), { fill: 'none', ...readStyle(mesh, false) })
}
