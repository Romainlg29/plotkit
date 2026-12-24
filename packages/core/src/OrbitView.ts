import { readTransition, Transition, type TransitionOptions } from './Transition.js'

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
  /** Glides to where it is turned to, back after a reset, and as keys turn it. What follows the hand never does. Default: false. */
  transition?: boolean | TransitionOptions
}

/** Where the reader stands, and how close. */
type OrbitPlace = Pick<OrbitView, 'azimuthDegrees' | 'elevationDegrees' | 'zoom' | 'panX' | 'panY'>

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
  /** How it goes where it is told to; false for at once. */
  transition: boolean | TransitionOptions
  protected readonly start: { readonly azimuthDegrees: number; readonly elevationDegrees: number }
  protected readonly limits: Required<Omit<OrbitViewOptions, 'azimuthDegrees' | 'elevationDegrees' | 'transition'>>
  protected readonly listeners = new Set<() => void>()
  protected journey: { readonly from: OrbitPlace; readonly to: OrbitPlace } | null = null
  protected readonly runner = new Transition(progress => this.travel(progress))

  constructor({
    azimuthDegrees = 30,
    elevationDegrees = 25,
    minimumElevationDegrees = -90,
    maximumElevationDegrees = 90,
    minimumZoom = 0.5,
    maximumZoom = 50,
    transition = false,
  }: OrbitViewOptions = {}) {
    if (!(minimumZoom > 0) || !(maximumZoom >= minimumZoom)) {
      throw new Error(`OrbitView: minimumZoom (${minimumZoom}) must be above 0 and at most maximumZoom (${maximumZoom}).`)
    }

    if (!(minimumElevationDegrees >= -90) || !(maximumElevationDegrees <= 90) || !(maximumElevationDegrees >= minimumElevationDegrees)) {
      throw new Error(`OrbitView: elevations go from -90 to 90, the lowest first, not from ${minimumElevationDegrees} to ${maximumElevationDegrees}.`)
    }

    this.transition = transition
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

  /** Moves the reader around the plot. At once, unless given a transition. */
  turnBy(azimuthDegrees: number, elevationDegrees = 0, transition: boolean | TransitionOptions = false): void {
    const from = this.readDestination(transition !== false)

    this.turnTo(from.azimuthDegrees + azimuthDegrees, from.elevationDegrees + elevationDegrees, transition)
  }

  /** Puts the reader at an angle. */
  turnTo(azimuthDegrees: number, elevationDegrees = this.elevationDegrees, transition = this.transition): void {
    if (!Number.isFinite(azimuthDegrees) || !Number.isFinite(elevationDegrees)) {
      throw new Error(`OrbitView: cannot turn to ${azimuthDegrees} and ${elevationDegrees} degrees.`)
    }

    const { minimumElevationDegrees, maximumElevationDegrees } = this.limits
    const next = { azimuthDegrees: azimuthDegrees % 360, elevationDegrees: clamp(elevationDegrees, minimumElevationDegrees, maximumElevationDegrees) }

    this.go(next, transition)
  }

  /** Zooms by a factor around a point, given as `panX` and `panY` are. Default: the middle of the area. At once, unless given a transition. */
  zoomBy(factor: number, x = 0, y = 0, transition: boolean | TransitionOptions = false): void {
    const from = this.readDestination(transition !== false)
    const zoom = clamp(from.zoom * factor, this.limits.minimumZoom, this.limits.maximumZoom)
    const ratio = zoom / from.zoom

    this.go({ zoom, ...this.limitPan(x + (from.panX - x) * ratio, y + (from.panY - y) * ratio, zoom) }, transition)
  }

  /** Moves the plot on screen, by fractions of the shorter side of its area. At once, unless given a transition. */
  panBy(x: number, y: number, transition: boolean | TransitionOptions = false): void {
    const from = this.readDestination(transition !== false)

    this.go(this.limitPan(from.panX + x, from.panY + y, from.zoom), transition)
  }

  /** Goes back to where the reader started. */
  reset(transition = this.transition): void {
    this.go({ ...this.start, zoom: 1, panX: 0, panY: 0 }, transition)
  }

  /** Some of the plot always stays in view. */
  protected limitPan(x: number, y: number, zoom: number): { panX: number; panY: number } {
    const furthest = Math.max(0.5, zoom * 0.6)

    return { panX: clamp(x, -furthest, furthest), panY: clamp(y, -furthest, furthest) }
  }

  /** Where the reader will stand, so that a key pressed again goes on from there, or where they are now. */
  protected readDestination(isGliding: boolean): OrbitPlace {
    if (isGliding && this.journey !== null) return this.journey.to

    const { azimuthDegrees, elevationDegrees, zoom, panX, panY } = this

    return { azimuthDegrees, elevationDegrees, zoom, panX, panY }
  }

  /** Moves at once, or sets off. */
  protected go(next: Partial<OrbitPlace>, transition: boolean | TransitionOptions): void {
    const options = readTransition(transition)

    if (options === null) {
      this.runner.stop()
      this.journey = null
      this.change(next)

      return
    }

    const to = { ...this.readDestination(true), ...next }
    const from = this.readDestination(false)
    const turn = to.azimuthDegrees - from.azimuthDegrees

    // The short way around
    this.journey = { from: { ...from, azimuthDegrees: from.azimuthDegrees + Math.round(turn / 360) * 360 }, to }
    this.runner.run(options)
  }

  protected travel(progress: number): void {
    const { journey } = this

    if (journey === null) return

    const { from, to } = journey
    const mix = (name: keyof OrbitPlace): number => (progress === 1 ? to[name] : from[name] + (to[name] - from[name]) * progress)

    if (progress === 1) this.journey = null

    this.change({
      azimuthDegrees: mix('azimuthDegrees'),
      elevationDegrees: mix('elevationDegrees'),
      zoom: mix('zoom'),
      panX: mix('panX'),
      panY: mix('panY'),
    })
  }

  protected change(next: Partial<OrbitPlace>): void {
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
