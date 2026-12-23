/** The options of an `OrbitView`: where the reader starts, and how far they can go. */
export interface OrbitViewOptions {
  /** Where the reader stands around the z axis: 0 in front of x, 90 on its right side. Default: 30. */
  azimuthDegrees?: number
  /** How high they stand: 0 level with the floor, 90 above it. Default: 25. */
  elevationDegrees?: number
  /** Default: -90, from under the floor. */
  minimumElevationDegrees?: number
  /** Default: 90, straight down. */
  maximumElevationDegrees?: number
  /** Default: 0.5. */
  minimumZoom?: number
  /** Default: 50. */
  maximumZoom?: number
}

/** A direction in a 3D plot: along x, y and z. */
export type Direction = readonly [x: number, y: number, z: number]

const RADIANS_PER_DEGREE = Math.PI / 180

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))

/**
 * Where a 3D plot is seen from. Interactions turn, zoom and move it. Give the same one to several plots and they turn together,
 * on one canvas or many.
 *
 * @example
 * ```ts
 * import { OrbitView } from '@plotkit/core'
 * const orbit = new OrbitView({ azimuthDegrees: 45, minimumElevationDegrees: 0 })
 * const stop = orbit.subscribe(() => console.log(orbit.azimuthDegrees, orbit.elevationDegrees))
 * orbit.turnBy(10, 5)
 * orbit.reset()
 * stop()
 * ```
 */
export class OrbitView {
  azimuthDegrees: number
  elevationDegrees: number
  /** How many times larger than at first. */
  zoom = 1
  /** How far the middle of the plot was moved right and up, as fractions of the shorter side of its area. */
  panX = 0
  panY = 0
  /** Grows with every change. */
  version = 0
  protected readonly start: { readonly azimuthDegrees: number; readonly elevationDegrees: number }
  protected readonly limits: Required<Omit<OrbitViewOptions, 'azimuthDegrees' | 'elevationDegrees'>>
  protected readonly listeners = new Set<() => void>()

  constructor({
    azimuthDegrees = 30,
    elevationDegrees = 25,
    minimumElevationDegrees = -90,
    maximumElevationDegrees = 90,
    minimumZoom = 0.5,
    maximumZoom = 50,
  }: OrbitViewOptions = {}) {
    if (!(minimumZoom > 0) || !(maximumZoom >= minimumZoom)) {
      throw new Error(`OrbitView: minimumZoom (${minimumZoom}) must be above 0 and at most maximumZoom (${maximumZoom}).`)
    }

    if (!(minimumElevationDegrees >= -90) || !(maximumElevationDegrees <= 90) || !(maximumElevationDegrees >= minimumElevationDegrees)) {
      throw new Error(`OrbitView: elevations go from -90 to 90, the lowest first, not from ${minimumElevationDegrees} to ${maximumElevationDegrees}.`)
    }

    this.limits = { minimumElevationDegrees, maximumElevationDegrees, minimumZoom, maximumZoom }
    this.start = { azimuthDegrees, elevationDegrees: clamp(elevationDegrees, minimumElevationDegrees, maximumElevationDegrees) }
    this.azimuthDegrees = this.start.azimuthDegrees
    this.elevationDegrees = this.start.elevationDegrees
  }

  /** The direction on screen to the right, the one up, and the one towards the reader. */
  get directions(): { readonly right: Direction; readonly up: Direction; readonly toward: Direction } {
    const azimuth = this.azimuthDegrees * RADIANS_PER_DEGREE
    const elevation = this.elevationDegrees * RADIANS_PER_DEGREE
    const [sine, cosine] = [Math.sin(azimuth), Math.cos(azimuth)]
    const [height, reach] = [Math.sin(elevation), Math.cos(elevation)]

    return { right: [cosine, sine, 0], up: [-sine * height, cosine * height, reach], toward: [sine * reach, -cosine * reach, height] }
  }

  /** Calls `listener` after every change. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** `version`, as a stable function for `useSyncExternalStore`. */
  getVersion = (): number => this.version

  /** Moves the reader around the plot. */
  turnBy(azimuthDegrees: number, elevationDegrees = 0): void {
    this.turnTo(this.azimuthDegrees + azimuthDegrees, this.elevationDegrees + elevationDegrees)
  }

  /** Puts the reader at an angle. */
  turnTo(azimuthDegrees: number, elevationDegrees = this.elevationDegrees): void {
    if (!Number.isFinite(azimuthDegrees) || !Number.isFinite(elevationDegrees)) {
      throw new Error(`OrbitView: cannot turn to ${azimuthDegrees} and ${elevationDegrees} degrees.`)
    }

    const { minimumElevationDegrees, maximumElevationDegrees } = this.limits

    this.change({ azimuthDegrees: azimuthDegrees % 360, elevationDegrees: clamp(elevationDegrees, minimumElevationDegrees, maximumElevationDegrees) })
  }

  /** Zooms by a factor around a point, given as `panX` and `panY` are. Default: the middle of the area. */
  zoomBy(factor: number, x = 0, y = 0): void {
    const zoom = clamp(this.zoom * factor, this.limits.minimumZoom, this.limits.maximumZoom)
    const ratio = zoom / this.zoom

    this.change({ zoom, ...this.limitPan(x + (this.panX - x) * ratio, y + (this.panY - y) * ratio, zoom) })
  }

  /** Moves the plot on screen, by fractions of the shorter side of its area. */
  panBy(x: number, y: number): void {
    this.change(this.limitPan(this.panX + x, this.panY + y, this.zoom))
  }

  /** Goes back to where the reader started. */
  reset(): void {
    this.change({ ...this.start, zoom: 1, panX: 0, panY: 0 })
  }

  /** Some of the plot always stays in view. */
  protected limitPan(x: number, y: number, zoom: number): { panX: number; panY: number } {
    const furthest = Math.max(0.5, zoom * 0.6)

    return { panX: clamp(x, -furthest, furthest), panY: clamp(y, -furthest, furthest) }
  }

  protected change(next: Partial<Pick<OrbitView, 'azimuthDegrees' | 'elevationDegrees' | 'zoom' | 'panX' | 'panY'>>): void {
    const { azimuthDegrees, elevationDegrees, zoom, panX, panY } = this

    Object.assign(this, next)
    if (
      azimuthDegrees === this.azimuthDegrees &&
      elevationDegrees === this.elevationDegrees &&
      zoom === this.zoom &&
      panX === this.panX &&
      panY === this.panY
    ) {
      return
    }

    this.version++
    for (const listener of this.listeners) listener()
  }
}
