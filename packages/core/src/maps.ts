/** Places on the Earth, as GeoJSON writes them: `FeatureCollection`, with polygons. */
export interface RegionCollection {
  readonly features: readonly {
    readonly properties?: unknown
    readonly geometry: { readonly type: string; readonly coordinates?: unknown } | null
  }[]
}

/**
 * How the globe is laid flat: `'equalEarth'` keeps the areas of countries, `'mercator'` their shapes, as street maps do, and `'plain'`
 * takes degrees as they are.
 */
export type MapProjection = 'equalEarth' | 'mercator' | 'plain'

type Ring = readonly (readonly number[])[]

const RADIANS_PER_DEGREE = Math.PI / 180
/** Past it, a Mercator map goes on for ever. */
const MERCATOR_LIMIT = 85
const FACTORS = [1.340264, -0.081106, 0.000893, 0.003796] as const
const SLOPE = Math.sqrt(3) / 2

const projectEqualEarth = (longitude: number, latitude: number): readonly [x: number, y: number] => {
  const angle = Math.asin(SLOPE * Math.sin(latitude * RADIANS_PER_DEGREE))
  const square = angle * angle
  const sixth = square ** 3
  const [first, second, third, fourth] = FACTORS
  const slope = first + 3 * second * square + sixth * (7 * third + 9 * fourth * square)

  return [(longitude * Math.cos(angle)) / (SLOPE * slope), (angle * (first + second * square + sixth * (third + fourth * square))) / RADIANS_PER_DEGREE]
}

/**
 * Where a longitude and a latitude, in degrees, are on a map: for points over a region mark with the same projection.
 *
 * @example
 * ```ts
 * import { projectLocation } from '@plotkit/core'
 * const [x, y] = projectLocation(-4.49, 48.39)
 * ```
 */
export const projectLocation = (longitude: number, latitude: number, projection: MapProjection = 'equalEarth'): readonly [x: number, y: number] => {
  if (projection === 'plain') return [longitude, latitude]

  if (projection === 'equalEarth') return projectEqualEarth(longitude, latitude)

  const limited = Math.min(MERCATOR_LIMIT, Math.max(-MERCATOR_LIMIT, latitude))

  return [longitude, Math.log(Math.tan(Math.PI / 4 + (limited * RADIANS_PER_DEGREE) / 2)) / RADIANS_PER_DEGREE]
}

type Point = readonly [longitude: number, latitude: number]

const HALF_TURN = 180
const TURN = 360

/** The same ring with longitudes that go on past 180 where they would jump to -180. */
const unwrap = (ring: Ring): Point[] => {
  const points: [number, number][] = []
  let shift = 0

  for (const [i, [longitude = 0, latitude = 0]] of ring.entries()) {
    const step = i === 0 ? 0 : longitude - ring[i - 1]![0]!

    if (Math.abs(step) > HALF_TURN) shift -= Math.sign(step) * TURN

    points.push([longitude + shift, latitude])
  }

  // A ring that ends a turn further goes around a pole
  if (Math.abs(shift) === TURN) {
    const pole = points.reduce((sum, [, latitude]) => sum + latitude, 0) < 0 ? -90 : 90

    points.push([points.at(-1)![0], pole], [points[0]![0], pole], points[0]!)
  }

  return points
}

/** What of a ring is on one side of a meridian. */
const cutRing = (ring: readonly Point[], meridian: number, isEast: boolean): Point[] => {
  const isKept = ([longitude]: Point): boolean => (isEast ? longitude >= meridian : longitude <= meridian)

  return ring.flatMap((point, i): Point[] => {
    const before = ring.at(i - 1)!
    const kept = isKept(point) ? [point] : []

    if (isKept(before) === isKept(point)) return kept

    const part = (meridian - before[0]) / (point[0] - before[0])

    return [[meridian, before[1] + part * (point[1] - before[1])], ...kept]
  })
}

/** The pieces of a ring between -180 and 180. */
const splitRing = (ring: Ring): Point[][] => {
  const points = unwrap(ring)

  return [-TURN, 0, TURN]
    .map(shift => {
      const moved = points.map(([longitude, latitude]): Point => [longitude + shift, latitude])

      return cutRing(cutRing(moved, -HALF_TURN, true), HALF_TURN, false)
    })
    .filter(piece => piece.length > 2 && piece.some(([longitude]) => Math.abs(longitude) < HALF_TURN))
}

const crossesEdge = (ring: Ring): boolean => ring.some((point, i) => i > 0 && Math.abs(point[0]! - ring[i - 1]![0]!) > HALF_TURN)

/** A polygon as one or more that stay on the map: what crosses the 180th meridian goes on at its other side. */
const splitPolygon = ([outline = [], ...holes]: readonly Ring[]): Ring[][] => {
  if (!crossesEdge(outline)) return [[outline, ...holes]]

  const pieces = splitRing(outline).map((piece): Ring[] => [piece])

  for (const hole of holes.flatMap(ring => splitRing(ring))) {
    const piece = pieces.find(([edge]) => {
      const longitudes = edge!.map(([longitude]) => longitude!)

      return hole[0]![0] >= Math.min(...longitudes) && hole[0]![0] <= Math.max(...longitudes)
    })

    piece?.push(hole)
  }

  return pieces
}

/**
 * The outlines of the regions of a GeoJSON file, on a map: per region its polygons, per polygon its outline and then its holes, each as
 * x and y one after the other. It is what a shape mark draws. Points and lines come out empty.
 *
 * @example
 * ```ts
 * import { projectRegions, type RegionCollection } from '@plotkit/core'
 * import { Plot, ShapeMark } from '@plotkit/three'
 * declare const countries: RegionCollection
 * const plot = new Plot({ aspect: 1 }).add(new ShapeMark({ shapes: projectRegions(countries, 'mercator') }))
 * ```
 */
export const projectRegions = (regions: RegionCollection, projection: MapProjection = 'equalEarth'): Float64Array[][][] =>
  regions.features.map(({ geometry }) => {
    const polygons =
      geometry?.type === 'Polygon' ? [geometry.coordinates as Ring[]] : geometry?.type === 'MultiPolygon' ? (geometry.coordinates as Ring[][]) : []

    return polygons
      .flatMap(polygon => splitPolygon(polygon))
      .map(rings => rings.map(ring => Float64Array.from(ring.flatMap(([longitude, latitude]) => projectLocation(longitude!, latitude!, projection)))))
  })
