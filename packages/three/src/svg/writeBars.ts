import type { PlotMesh } from '../nodes/PlotMesh.js'
import { countInstances, isInClip, projectPoint, readColor, readFloats, type SvgWriter } from './meshNumbers.js'
import { type FilledShape, writeFilledShapes, writeNumber, writePath, writePoint } from './svgText.js'
import { writeBox } from './writeFills.js'

type Corners = readonly [firstX: number, firstY: number, secondX: number, secondY: number]

/** As the shader of a box has them: its gap and its corners that stay square on the base. */
const writeRectangle = (mesh: PlotMesh, [firstX, firstY, secondX, secondY]: Corners): string | null => {
  const { style, detail } = mesh
  const [first, second] = [projectPoint(mesh, firstX, firstY), projectPoint(mesh, secondX, secondY)]
  const [x, y] = [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2]
  const isAcross = style.w > 0.5
  const [least, gap] = [detail.x / 2, style.z / 2]
  const halfWidth = Math.max(Math.abs(second[0] - first[0]) / 2, isAcross ? least : 0) - (isAcross ? 0 : gap)
  const halfHeight = Math.max(Math.abs(second[1] - first[1]) / 2, isAcross ? 0 : least) - (isAcross ? gap : 0)

  if (!(halfWidth > 0) || !(halfHeight > 0) || !isInClip(mesh, x, y, Math.max(halfWidth, halfHeight))) return null

  const radius = Math.min(style.x, halfWidth, halfHeight)
  const isBaseSquare = style.y > 0.5
  // Which way it goes from its base
  const away = isAcross ? [second[0] - first[0], 0] : [0, second[1] - first[1]]
  const readRadius = (cornerX: number, cornerY: number): number => (isBaseSquare && cornerX * away[0]! + cornerY * away[1]! < 0 ? 0 : radius)

  return writeBox({ left: x - halfWidth, top: y - halfHeight, width: halfWidth * 2, height: halfHeight * 2 }, [
    readRadius(-1, -1),
    readRadius(1, -1),
    readRadius(1, 1),
    readRadius(-1, 1),
  ])
}

/** Points along the round corner of a piece of a ring. */
const CORNER_STEPS = 6

/** A piece of a ring as it is drawn: from which angle to which at each radius, and how round its corners are. */
interface Sector {
  readonly middle: number
  readonly inner: number
  readonly outer: number
  readonly innerRadius: number
  readonly outerRadius: number
  readHalfAngle(radius: number): number
}

const writeSector = ({ polar }: PlotMesh, { middle, inner, outer, innerRadius, outerRadius, readHalfAngle }: Sector): string => {
  const locate = (radius: number, angle: number): string => writePoint(polar.x + Math.cos(angle) * radius, polar.y + Math.sin(angle) * radius)
  /** From the side to the end of the piece, on one side of its middle. */
  const listCorner = (side: 1 | -1, end: number, inwards: 1 | -1, round: number): [radius: number, angle: number][] =>
    Array.from({ length: round > 0 ? CORNER_STEPS + 1 : 1 }, (_empty, i) => {
      const turned = round > 0 ? (i / CORNER_STEPS) * (Math.PI / 2) : Math.PI / 2
      const radius = Math.max(end + inwards * round * (1 - Math.sin(turned)), 1e-3)

      return [radius, middle + side * Math.max(0, readHalfAngle(radius) - (round * (1 - Math.cos(turned))) / radius)]
    })
  const corners = [
    listCorner(-1, outer, -1, outerRadius),
    listCorner(1, outer, -1, outerRadius).toReversed(),
    listCorner(1, inner, 1, innerRadius),
    listCorner(-1, inner, 1, innerRadius).toReversed(),
  ] as const
  const writeArc = (from: readonly [number, number], to: readonly [number, number]): string => {
    const isLong = Math.abs(to[1] - from[1]) > Math.PI ? 1 : 0

    return `A${writeNumber(to[0])} ${writeNumber(to[0])} 0 ${isLong} ${to[1] > from[1] ? 1 : 0} ${locate(...to)}`
  }
  const writeCorner = (corner: readonly [number, number][]): string => corner.map(point => `L${locate(...point)}`).join('')

  return writePath(
    [
      `M${writeCorner(corners[0]).slice(1)}`,
      writeArc(corners[0].at(-1)!, corners[1][0]!),
      writeCorner(corners[1].slice(1)),
      writeCorner(corners[2]),
      inner > 0.01 ? writeArc(corners[2].at(-1)!, corners[3][0]!) : '',
      writeCorner(corners[3].slice(1)),
      'Z',
    ].join(''),
  )
}

const writeRing = ({ polar }: PlotMesh, inner: number, outer: number): string => {
  const circle = (radius: number): string => {
    const size = writeNumber(radius)

    return `M${writePoint(polar.x - radius, polar.y)}a${size} ${size} 0 1 0 ${writeNumber(radius * 2)} 0a${size} ${size} 0 1 0 ${writeNumber(-radius * 2)} 0Z`
  }

  return writePath(circle(outer) + (inner > 0.01 ? circle(inner) : ''), { 'fill-rule': 'evenodd' })
}

const writeRingPiece = (mesh: PlotMesh, corners: Corners): string | null => {
  const { projection, style } = mesh
  const [firstAngle, secondAngle] = [corners[0] * projection.x + projection.y, corners[2] * projection.x + projection.y]
  const [firstRadius, secondRadius] = [corners[1] * projection.z + projection.w, corners[3] * projection.z + projection.w]
  const halfAngle = Math.min(Math.abs(secondAngle - firstAngle) / 2, Math.PI)
  const isAcross = style.w > 0.5
  const [gap, radialGap] = isAcross ? [0, style.z / 2] : [style.z / 2, 0]
  const inner = Math.max(Math.min(firstRadius, secondRadius), 0) + radialGap
  const outer = Math.max(firstRadius, secondRadius, 0) - radialGap

  if (!(outer > inner) || !(halfAngle > 0)) return null

  if (halfAngle > Math.PI - 1e-4) return writeRing(mesh, inner, outer)

  const readHalfAngle = (radius: number): number => halfAngle - gap / radius
  const width = readHalfAngle((inner + outer) / 2) * ((inner + outer) / 2)

  // Too thin for its gap
  if (readHalfAngle(outer) <= 0) return null

  const round = Math.max(0, Math.min(style.x, width, (outer - inner) / 2))
  const isBaseSquare = style.y > 0.5

  return writeSector(mesh, {
    middle: (firstAngle + secondAngle) / 2,
    // The sides of a slice with a gap meet before the centre
    inner: Math.max(inner, Math.min(gap / halfAngle, outer)),
    outer,
    innerRadius: isBaseSquare && firstRadius < secondRadius ? 0 : round,
    outerRadius: isBaseSquare && firstRadius > secondRadius ? 0 : round,
    readHalfAngle,
  })
}

/**
 * Bars, tiles, slices and rings.
 *
 * @internal
 */
export const writeBars: SvgWriter = (mesh, { maximumShapes }) => {
  const list = readFloats(mesh, 'corners')
  const shapes: FilledShape[] = []
  const write = mesh.polar.z > 0.5 ? writeRingPiece : writeRectangle

  for (let i = 0; i < countInstances(mesh); i++) {
    const element = write(mesh, list.subarray(i * 4, i * 4 + 4) as unknown as Corners)

    if (element !== null) shapes.push({ fill: readColor(mesh, i), element })

    if (shapes.length > maximumShapes) return null
  }

  return writeFilledShapes(shapes)
}
