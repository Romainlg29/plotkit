import type { PlotMesh } from '../nodes/PlotMesh.js'
import { countInstances, projectPoint, readColor, readFloats, type SvgContext, type SvgWriter } from './meshNumbers.js'
import { type FilledShape, type SvgColor, writeElement, writeFilledShapes, writeNumber, writePaint, writePath, writePoint } from './svgText.js'

const PIECES_PER_SHAPE = 5

/** Fades from the base to the line: the alpha goes up over some pixels on both sides of a base that is level. */
const writeAreaFill = (mesh: PlotMesh, { definitions }: SvgContext): Record<string, string | number | undefined> => {
  const { paint, style } = mesh
  const [, base] = projectPoint(mesh, 0, style.x)
  const reach = Math.max(style.z, 1)
  const stops = [paint.w, style.y, paint.w].map((alpha, i) =>
    writeElement('stop', { offset: i / 2, ...writePaint('stop', [paint.x, paint.y, paint.z, alpha]) }),
  )

  return {
    fill: definitions.add('linearGradient', { gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: base - reach, y2: base + reach }, stops.join('')),
  }
}

/**
 * The surface between a line and its base: along one, and back along the other.
 *
 * @internal
 */
export const writeAreas: SvgWriter = (mesh, context) => {
  const { paint, style, polar } = mesh
  const count = countInstances(mesh)
  const [segments, bases] = [readFloats(mesh, 'segment'), readFloats(mesh, 'segmentBase')]
  const hasOwnBase = style.w > 0.5
  const isFading = Math.abs(style.y - paint.w) > 1e-3

  // A gradient that follows a curve has no counterpart in SVG
  if (count > context.maximumShapes * PIECES_PER_SHAPE || (isFading && (hasOwnBase || polar.z > 0.5))) return null

  const parts: { line: string[]; base: string[] }[] = []

  for (let i = 0; i < count; i++) {
    const [startX, startY, endX, endY] = segments.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number]
    const [startBase, endBase] = hasOwnBase ? [bases[i * 2]!, bases[i * 2 + 1]!] : [style.x, style.x]
    const isJoined = i > 0 && segments[i * 4 - 2] === startX && segments[i * 4 - 1] === startY && (!hasOwnBase || bases[i * 2 - 1] === startBase)

    if (!isJoined) {
      parts.push({ line: [writePoint(...projectPoint(mesh, startX, startY))], base: [writePoint(...projectPoint(mesh, startX, startBase))] })
    }

    parts.at(-1)!.line.push(writePoint(...projectPoint(mesh, endX, endY)))
    parts.at(-1)!.base.push(writePoint(...projectPoint(mesh, endX, endBase)))
  }

  const fill = isFading ? writeAreaFill(mesh, context) : writePaint('fill', [paint.x, paint.y, paint.z, paint.w])

  return parts.length === 0 ? '' : writePath(parts.map(({ line, base }) => `M${[...line, ...base.toReversed()].join('L')}Z`).join(''), fill)
}

/** The outlines of polygons, from the soft edge around them, which goes along each side of each ring. */
const listPolygons = (mesh: PlotMesh): { corner: number; path: string }[] => {
  const [positions, neighbors] = [readFloats(mesh, 'position'), readFloats(mesh, 'neighbor')]
  const corners = positions.length / 3
  const polygons: { corner: number; path: string }[] = []
  let ring: readonly [x: number, y: number] | null = null
  let isInside = true

  for (let corner = 0; corner < corners;) {
    const [x, y] = [positions[corner * 3]!, positions[corner * 3 + 1]!]
    const [nextX, nextY] = [neighbors[corner * 2]!, neighbors[corner * 2 + 1]!]

    // A corner inside is its own neighbour
    if (x === nextX && y === nextY) {
      isInside = true
      corner += 3
      continue
    }

    if (isInside) polygons.push({ corner, path: '' })

    isInside = false
    const polygon = polygons.at(-1)!

    if (ring === null) {
      ring = [x, y]
      polygon.path += `M${writePoint(...projectPoint(mesh, x, y))}`
    }

    if (ring[0] === nextX && ring[1] === nextY) {
      ring = null
      polygon.path += 'Z'
    } else polygon.path += `L${writePoint(...projectPoint(mesh, nextX, nextY))}`

    corner += 6
  }

  return polygons
}

const writePolygonShapes = (mesh: PlotMesh, { maximumShapes }: SvgContext, readFill: (corner: number) => SvgColor): string | null => {
  if (mesh.geometry.getAttribute('position').count > maximumShapes * PIECES_PER_SHAPE * 9) return null

  const shapes = listPolygons(mesh).map(({ corner, path }): FilledShape => ({
    fill: readFill(corner),
    // Holes are rings inside others
    element: writePath(path, { 'fill-rule': 'evenodd' }),
  }))

  return writeFilledShapes(shapes)
}

/** @internal */
export const writePolygons: SvgWriter = (mesh, context) => {
  const { paint } = mesh

  return writePolygonShapes(mesh, context, () => [paint.x, paint.y, paint.z, paint.w])
}

/** @internal */
export const writeShapes: SvgWriter = (mesh, context) => writePolygonShapes(mesh, context, corner => readColor(mesh, corner))

/**
 * A rectangle with a radius for each corner, clockwise from the top left.
 *
 * @internal
 */
export const writeBox = (
  { left, top, width, height }: { left: number; top: number; width: number; height: number },
  radii: readonly [number, number, number, number],
): string => {
  const [first, ...others] = radii

  if (others.every(radius => radius === first)) return writeElement('rect', { x: left, y: top, width, height, rx: first === 0 ? undefined : first })

  const [right, bottom] = [left + width, top + height]
  const [topLeft, topRight, bottomRight, bottomLeft] = radii
  const turn = (radius: number, x: number, y: number): string =>
    radius === 0 ? '' : `A${writeNumber(radius)} ${writeNumber(radius)} 0 0 1 ${writePoint(x, y)}`

  return writePath(
    [
      `M${writePoint(left + topLeft, top)}L${writePoint(right - topRight, top)}`,
      turn(topRight, right, top + topRight),
      `L${writePoint(right, bottom - bottomRight)}`,
      turn(bottomRight, right - bottomRight, bottom),
      `L${writePoint(left + bottomLeft, bottom)}`,
      turn(bottomLeft, left, bottom - bottomLeft),
      `L${writePoint(left, top + topLeft)}`,
      turn(topLeft, left + topLeft, top),
      'Z',
    ].join(''),
  )
}
