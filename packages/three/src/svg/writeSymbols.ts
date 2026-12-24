import { HEAD } from '../materials/arrowMaterial.js'
import type { PlotMesh } from '../nodes/PlotMesh.js'
import { countInstances, isInClip, projectPoint, readColor, readFloats, readRamped, type SvgWriter } from './meshNumbers.js'
import { type FilledShape, writeCircle, writeElement, writeFilledShapes, writePaint, writePath, writePoint } from './svgText.js'

type Points = readonly (readonly [x: number, y: number])[]

const writeOutline = (points: Points): string => `M${points.map(point => writePoint(...point)).join('L')}Z`

const listBox = (halfWidth: number, halfHeight: number): Points => [
  [-halfWidth, -halfHeight],
  [halfWidth, -halfHeight],
  [halfWidth, halfHeight],
  [-halfWidth, halfHeight],
]

/** The corners of a symbol around its middle, by the number its shader knows it by. A circle, 0, has none. */
const listCorners = (symbol: number, radius: number): Points => {
  // As thick as the shader draws it
  const thick = Math.max(radius * 0.15, 0.75)

  switch (symbol) {
    case 1:
      return listBox(radius, radius)
    case 2: {
      const reach = radius * Math.SQRT2

      return [
        [0, -reach],
        [reach, 0],
        [0, reach],
        [-reach, 0],
      ]
    }
    case 3: {
      const half = (radius * Math.sqrt(3)) / 2

      return [
        [0, -radius],
        [half, radius / 2],
        [-half, radius / 2],
      ]
    }
    case 4: {
      const quarter: Points = [
        [thick, -thick],
        [radius, -thick],
        [radius, thick],
      ]

      // The same corner, turned four times
      return [0, 1, 2, 3].flatMap(turns =>
        quarter.map(([x, y]) => ([[x, y] as const, [-y, x] as const, [-x, -y] as const, [y, -x] as const] as const)[turns as 0 | 1 | 2 | 3]),
      )
    }
    default:
      return listBox(radius, thick)
  }
}

const writeSymbol = (symbol: number, radius: number, [x, y]: readonly [x: number, y: number]): string =>
  symbol === 0 ? writeCircle(x, y, radius) : writePath(writeOutline(listCorners(symbol, radius).map(([across, down]) => [x + across, y + down] as const)))

/**
 * The symbols of a scatter, those that show.
 *
 * @internal
 */
export const writeSymbols: SvgWriter = (mesh, { maximumShapes }) => {
  const { style, detail, paint, valueRange } = mesh
  const [centers, sizes, values] = [readFloats(mesh, 'center'), readFloats(mesh, 'size'), readFloats(mesh, 'value')]
  const shapes: FilledShape[] = []

  for (let i = 0; i < countInstances(mesh); i++) {
    const [value, radius] = [values[i]!, style.x * sizes[i]!]
    const point = projectPoint(mesh, centers[i * 2]!, centers[i * 2 + 1]!)

    if (!(radius >= 0) || value < valueRange.z || value > valueRange.w || !isInClip(mesh, ...point, radius + style.z)) continue

    shapes.push({ fill: readColor(mesh, i, readRamped(mesh, value)), element: writeSymbol(Math.round(style.y), radius, point) })
    if (shapes.length > maximumShapes) return null
  }

  const outline = style.z > 0 ? { ...writePaint('stroke', [detail.x, detail.y, detail.z, detail.w * paint.w]), 'stroke-width': style.z } : null
  const content = writeFilledShapes(shapes)

  return outline === null || content === '' ? content : writeElement('g', outline, content)
}

/** Which way a direction goes on screen from a place: what `projectDirection` does in the shader of the arrows. */
const projectDirection = ({ projection, polar }: PlotMesh, center: Points[number], direction: Points[number]): Points[number] => {
  const [across, up] = [direction[0] * projection.x, direction[1] * projection.z]

  if (polar.z <= 0.5) return [across, up]

  const [angle, radius] = [center[0] * projection.x + projection.y, center[1] * projection.z + projection.w]
  const around = radius * across

  return [Math.cos(angle) * up - Math.sin(angle) * around, Math.sin(angle) * up + Math.cos(angle) * around]
}

/** The corners of an arrow along its way, from its tail at 0, and across it. */
const listArrow = ({ style, detail }: PlotMesh, magnitude: number): { long: number; corners: Points } => {
  const headLength = style.y * HEAD.length
  const isHead = detail.z > 0.5
  const reach = style.x * (detail.y > 0.5 ? 1 : Math.min(magnitude * detail.x, 1))
  const size = isHead ? 1 : Math.min(reach / (headLength * HEAD.shortest), 1)
  const long = isHead ? headLength : reach
  const [neck, halfHead, halfShaft] = [long - headLength * size, style.y * HEAD.halfWidth * size, (style.y / 2) * Math.sqrt(size)]
  const head: Points = [
    [neck, halfHead],
    [long, 0],
    [neck, -halfHead],
  ]

  return {
    long,
    corners: isHead ? head : [[0, halfShaft], [neck, halfShaft], ...head, [neck, -halfShaft], [0, -halfShaft]],
  }
}

/**
 * The arrows of a field, and the heads on streamlines.
 *
 * @internal
 */
export const writeArrows: SvgWriter = (mesh, { maximumShapes }) => {
  const { style } = mesh
  const [centers, directions, magnitudes] = [readFloats(mesh, 'center'), readFloats(mesh, 'direction'), readFloats(mesh, 'magnitude')]
  const shapes: FilledShape[] = []

  for (let i = 0; i < countInstances(mesh); i++) {
    const magnitude = magnitudes[i]!
    const center = [centers[i * 2]!, centers[i * 2 + 1]!] as const
    const [x, y] = projectPoint(mesh, ...center)
    const [across, down] = projectDirection(mesh, center, [directions[i * 2]!, directions[i * 2 + 1]!])
    const length = Math.hypot(across, down)

    if (!(magnitude > 0) || length === 0 || !isInClip(mesh, x, y, style.x + style.y * HEAD.length)) continue

    const { long, corners } = listArrow(mesh, magnitude)
    const [forwardX, forwardY] = [across / length, down / length]
    const outline = corners.map(([along, aside]) => {
      const from = along - long * style.z

      return [x + forwardX * from - forwardY * aside, y + forwardY * from + forwardX * aside] as const
    })

    shapes.push({ fill: readColor(mesh, i, readRamped(mesh, magnitude)), element: writePath(writeOutline(outline)) })
    if (shapes.length > maximumShapes) return null
  }

  return writeFilledShapes(shapes)
}
