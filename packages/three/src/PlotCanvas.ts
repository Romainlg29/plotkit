import { cancelFrame, scheduleFrame } from '@plotkit/core'
import { OrthographicCamera, Scene } from 'three'

import type { Plot } from './Plot.js'
import type { ColorReader } from './PlotFrame.js'
import { createColorReader } from './plotColors.js'
import { type GridLayouts, placeCells } from './placeCells.js'
import { isCell } from './PlotGrid.js'
import { PlotPointer } from './PlotPointer.js'
import { type FrameCallback, FrameLoop, type FrameOptions } from './rendering/FrameLoop.js'
import { watchPageTheme } from './rendering/pageTheme.js'
import { acquireRenderer, type PlotBackend, type PlotRenderer, type RendererKind, releaseRenderer } from './rendering/PlotRenderer.js'

/** The options of a `PlotCanvas`. */
export interface PlotCanvasOptions {
  /** The element to fill. It needs a size of its own; `attach` gives it later. */
  container?: HTMLElement
  /** What a screen reader says the canvas shows. */
  label?: string
  /** The most device pixels per CSS pixel. Default: 2, beyond which a chart looks the same and costs more. */
  maximumPixelRatio?: number
  /** Default: `'auto'`, WebGPU where the browser has it. */
  backend?: 'auto' | 'webgl2'
}

/** How `PlotCanvas.toBlob` draws a picture. */
export interface PlotImageOptions {
  /** `'image/png'`, `'image/jpeg'` or `'image/webp'`. Default: `'image/png'`. */
  type?: string
  /**
   * How large the chart is laid out, in CSS pixels: a larger one gets more ticks, and text keeps its size. One alone keeps the proportions.
   * Default: as on the page.
   */
  width?: number
  height?: number
  /** Pixels of the image per CSS pixel: 3 makes the same picture sharper, for print. Default: as on the page. */
  pixelRatio?: number
  /** Any CSS colour behind the chart. Default: none, or white in a JPEG, which has no transparency. */
  background?: string
  /** From 0 to 1, for JPEG and WebP. Default: the browser's. */
  quality?: number
}

/** The largest side of an image that every GPU can draw. */
const LARGEST_IMAGE = 8192

type PictureSize = Pick<PlotImageOptions, 'width' | 'height' | 'pixelRatio'>

/** What an export draws from, while the plots are laid out at its size. */
export interface PictureStage {
  /** In CSS pixels. */
  readonly width: number
  readonly height: number
  readonly scene: Scene
  readonly readColor: ColorReader
  /** What the GPU draws of the scene, over a background or none. */
  drawPicture(background: PlotColor | null): HTMLCanvasElement
}

type PlotColor = ReturnType<ColorReader>

/** A canvas to draw a picture on. */
const createPicture = ({ width, height, pixelRatio }: Required<PictureSize>, background: PlotColor | null): HTMLCanvasElement => {
  const picture = document.createElement('canvas')

  picture.width = Math.round(width * pixelRatio)
  picture.height = Math.round(height * pixelRatio)
  if (Math.min(picture.width, picture.height) < 1 || Math.max(picture.width, picture.height) > LARGEST_IMAGE) {
    throw new Error(
      `PlotCanvas: cannot draw an image of ${width} by ${height} at ${pixelRatio} pixels each. Its sides must have from 1 to ${LARGEST_IMAGE} pixels.`,
    )
  }

  const context = picture.getContext('2d')

  if (context === null) throw new Error('PlotCanvas: the browser has no memory left for an image. Ask for a smaller one.')

  if (background !== null) {
    const [red, green, blue, alpha] = background

    context.fillStyle = `rgb(${red * 255} ${green * 255} ${blue * 255} / ${alpha})`
    context.fillRect(0, 0, picture.width, picture.height)
  }

  return picture
}

/** How often plots are laid out for one frame, at most: the first, one for a grid's axes, one for text. */
const MOST_ROUNDS = 4

/** Draws a little before a canvas scrolls into view. */
const VISIBILITY_MARGIN = '200px'

/**
 * A canvas for plots. It follows its container's size, colour and font, draws only when something changed and while it is on
 * screen, and shares one GPU device with every other on the page: use as many as the page has charts.
 *
 * @example
 * ```ts
 * import { LineMark, Plot, PlotCanvas } from '@plotkit/three'
 * const canvas = new PlotCanvas({ container: document.querySelector<HTMLElement>('#chart')!, label: 'Load over a day' })
 * canvas.add(new Plot({ x: [0, 3], y: [0, 10] }).add(new LineMark({ data: [2, 8, 3, 9] })))
 * // When the chart goes away
 * canvas.dispose()
 * ```
 */
export class PlotCanvas {
  protected readonly maximumPixelRatio: number
  protected readonly backendPreference: 'auto' | 'webgl2'
  protected readonly scene = new Scene()
  protected readonly camera = new OrthographicCamera(0, 1, 1, 0, -1, 1)
  protected canvas: HTMLCanvasElement | null = null
  protected label: string | undefined
  /** Each plot, and how to stop following it. */
  protected readonly plots = new Map<Plot, () => void>()
  protected container: HTMLElement | null = null
  protected renderer: PlotRenderer | null = null
  /** What the renderer asked for last can do. */
  protected rendererKind: RendererKind | null = null
  protected pointer: PlotPointer | null = null
  protected detachContainer: (() => void) | null = null
  protected width = 0
  protected height = 0
  protected pixelRatio = 1
  protected isVisible = true
  protected needsRender = true
  protected hasCheckedHeight = false
  protected readonly frameLoop = new FrameLoop()
  protected readonly gridLayouts: GridLayouts = new Map()

  constructor({ container, label, maximumPixelRatio = 2, backend = 'auto' }: PlotCanvasOptions = {}) {
    this.maximumPixelRatio = maximumPixelRatio
    this.backendPreference = backend
    this.label = label
    if (container !== undefined) this.attach(container)
  }

  /** The canvas on the page. Its container holds it once attached. */
  get element(): HTMLCanvasElement {
    // Made late, so that a server can render the page around it
    if (this.canvas === null) {
      this.canvas = document.createElement('canvas')
      // The ring of the focus goes inside: a container that hides what overflows would cut it
      this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;outline-offset:-2px'
      this.canvas.setAttribute('role', 'img')
      this.setLabel(this.label)
    }

    return this.canvas
  }

  /** What draws: null until the first frame, as the browser hands out a GPU asynchronously. */
  get backend(): PlotBackend | null {
    return this.renderer?.backend ?? null
  }

  /** What a screen reader says the canvas shows. */
  setLabel(label: string | undefined): void {
    this.label = label
    if (label === undefined) this.canvas?.removeAttribute('aria-label')
    else this.canvas?.setAttribute('aria-label', label)
  }

  /** Puts the canvas in an element, over its whole box, and starts drawing. */
  attach(container: HTMLElement): void {
    if (this.container === container) return

    this.detach()
    this.container = container
    // The canvas is laid over its container, so it never holds it open
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative'

    container.prepend(this.element)
    const sizes = new ResizeObserver(this.onResize)
    const visibility = new IntersectionObserver(this.onVisibility, { rootMargin: VISIBILITY_MARGIN })
    const stopTheme = watchPageTheme(this.applyTheme)

    sizes.observe(container)
    // A window moved to a screen with other pixels keeps its size
    globalThis.addEventListener('resize', this.onResize)
    visibility.observe(container)
    this.pointer = new PlotPointer({ element: this.element, listPlots: this.listPlots, findPlot: this.findPlot })
    this.detachContainer = () => {
      sizes.disconnect()
      globalThis.removeEventListener('resize', this.onResize)
      visibility.disconnect()
      stopTheme()
    }
    this.applyTheme()
    this.resize()
    this.updateStage()
    this.connect()
  }

  /** Takes the canvas off the page and lets go of the GPU. The plots stay, for another `attach`. */
  detach(): void {
    if (this.container === null) return

    this.detachContainer?.()
    this.detachContainer = null
    this.pointer?.dispose()
    this.pointer = null
    cancelFrame(this)
    this.releaseGpu()
    this.element.remove()
    this.container = null
    this.updateStage()
  }

  /** Adds plots. Give each a `region` to lay several out on one canvas. */
  add(...plots: Plot[]): this {
    for (const plot of plots) {
      if (this.plots.has(plot)) continue

      this.plots.set(plot, plot.subscribe(this.invalidate))
      this.scene.add(plot)
      this.placePlot(plot)
    }

    this.applyTheme()
    this.updateStage()
    if (this.rendererKind !== null && this.rendererKind !== this.wantedKind) {
      this.releaseGpu()
      this.connect()
    }

    this.invalidate()

    return this
  }

  /** Takes plots off, without disposing them. */
  remove(...plots: Plot[]): this {
    for (const plot of plots) {
      this.plots.get(plot)?.()
      if (!this.plots.delete(plot)) continue

      this.pointer?.forget(plot)
      plot.setStage(null)
      this.scene.remove(plot)
    }

    this.invalidate()

    return this
  }

  /** Asks for a frame. Plots do it themselves when anything they show changes. */
  invalidate = (): void => {
    this.needsRender = true
    if (this.renderer !== null && this.isVisible) scheduleFrame(this)
  }

  /**
   * Calls `callback` before each frame, while the canvas is on screen, until the function it returns is called. Change views, series
   * or options in it: the canvas draws them in the same frame. `fps` makes the calls less frequent.
   *
   * @example
   * ```ts
   * import { SampleSeries } from '@plotkit/core'
   * import { Chart, LineMark } from '@plotkit/three'
   * const signal = new SampleSeries({ capacity: 1000 })
   * const chart = new Chart({ container: document.querySelector<HTMLElement>('#chart')! }).add(new LineMark({ data: signal }))
   * const stop = chart.canvas.onFrame(seconds => signal.append(seconds, Math.sin(seconds)))
   * ```
   */
  onFrame(callback: FrameCallback, options?: FrameOptions): () => void {
    return this.frameLoop.add(callback, options)
  }

  /** Draws now if something changed. The canvas calls it once per frame at most; call it to have the picture at once. */
  render(): void {
    const { renderer, width, height } = this

    if (renderer === null || !this.isVisible || width === 0 || height === 0) return

    this.renderWith(renderer)
  }

  /**
   * The picture as an image file, drawn anew: as it is on the page, or at a size of its own. HTML over the canvas, such as a tooltip, is
   * not part of it.
   *
   * @example
   * ```ts
   * import type { PlotCanvas } from '@plotkit/three'
   * const saveImage = async (canvas: PlotCanvas) => {
   *   const link = document.createElement('a')
   *   link.href = URL.createObjectURL(await canvas.toBlob({ width: 1200, height: 630, pixelRatio: 2, background: 'white' }))
   *   link.download = 'chart.png'
   *   link.click()
   *   URL.revokeObjectURL(link.href)
   * }
   * ```
   */
  async toBlob(options: string | PlotImageOptions = {}): Promise<Blob> {
    const { type = 'image/png', background, quality, ...size } = typeof options === 'string' ? { type: options } : options
    const picture = this.drawPicture(size, background ?? (type === 'image/jpeg' ? '#ffffff' : null))
    const blob = await new Promise<Blob | null>(resolve => {
      picture.toBlob(resolve, type, quality)
    })

    // For a type it does not know, a browser writes a PNG
    if (blob?.type !== type) throw new Error(`PlotCanvas: the browser cannot write ${type}. Use 'image/png', which every one can.`)

    return blob
  }

  /** Detaches the canvas and disposes its plots with their marks. */
  dispose(): void {
    this.detach()
    for (const plot of [...this.plots.keys()]) {
      this.remove(plot)
      plot.dispose()
    }
  }

  /** Draws the plots at another size on a canvas of their own. */
  protected drawPicture(options: PictureSize, background: string | null): HTMLCanvasElement {
    if (this.renderer === null) throw new Error('PlotCanvas: attach it to an element, and wait for its first frame, before toBlob().')

    return this.drawAt(options, ({ readColor, drawPicture }) => drawPicture(background === null ? null : readColor(background)))
  }

  /**
   * Lays the plots out at another size, calls `draw`, and puts them back.
   *
   * @internal
   */
  drawAt<Result>(options: PictureSize, draw: (stage: PictureStage) => Result): Result {
    const { renderer, width: shownWidth, height: shownHeight, pixelRatio: shownRatio } = this
    const proportions = shownWidth / shownHeight || 1
    const width = options.width ?? (options.height === undefined ? shownWidth : options.height * proportions)
    const height = options.height ?? (options.width === undefined ? shownHeight : options.width / proportions)
    const { pixelRatio = shownRatio } = options

    if (!(width > 0) || !(height > 0) || !(pixelRatio > 0) || !Number.isFinite(width * height * pixelRatio)) {
      throw new Error(`PlotCanvas: cannot draw an image of ${width} by ${height} at ${pixelRatio} pixels each. Give it a width and a height above 0.`)
    }

    const restores = [...this.plots.keys()].map(plot => plot.keepLayout())

    try {
      this.setSize(width, height, pixelRatio)
      this.preparePlots(renderer)
      this.scene.updateMatrixWorld()

      return draw({
        width,
        height,
        scene: this.scene,
        readColor: createColorReader(this.element),
        drawPicture: background => {
          if (renderer === null) throw new Error('PlotCanvas: attach it to an element, and wait for its first frame, to draw a picture.')

          const picture = createPicture({ width, height, pixelRatio }, background)

          renderer.renderOnce(this.scene, this.camera, picture)

          return picture
        },
      })
    } finally {
      this.setSize(shownWidth, shownHeight, shownRatio)
      for (const restore of restores) restore()

      // Now, or HTML that follows the plot would stand in the picture's places until the next frame
      this.render()
    }
  }

  /** Text that fills the glyph atlas asks for another round, and so does a grid whose axes need more room than they had. */
  protected preparePlots(renderer: PlotRenderer | null): void {
    const plots = [...this.plots.keys()]

    for (let round = 0; round < MOST_ROUNDS; round++) {
      this.placeGrids()
      const stale = plots.filter(plot => plot.needsPrepare)

      if (stale.length === 0) return

      for (const plot of stale) plot.fitAxes()

      for (const plot of plots) plot.prepare(renderer?.renderer)
    }
  }

  protected placeGrids(): void {
    const { width, height, pixelRatio } = this

    placeCells(this.plots.keys(), this.gridLayouts, { width, height, pixelRatio })
    for (const plot of this.plots.keys()) {
      const { cellPlacement } = plot

      if (cellPlacement !== null) plot.position.set(cellPlacement.left, height - cellPlacement.top - cellPlacement.height, 0)
    }
  }

  protected renderWith(renderer: PlotRenderer): void {
    const { width, height, pixelRatio } = this

    // Before the marks update: this moves crosshairs
    this.pointer?.refresh()
    this.pointer?.adaptElement()
    this.needsRender = false
    this.preparePlots(renderer)
    // Plots that share a view ask for a frame as each fits it, and are all in this one
    if ([...this.plots.keys()].every(plot => !plot.needsPrepare)) {
      cancelFrame(this)
      this.needsRender = false
    }

    renderer.render(this.scene, this.camera, { canvas: this.element, width: Math.round(width * pixelRatio), height: Math.round(height * pixelRatio) })
  }

  /** Tells the plots where the HTML over them goes. */
  protected updateStage(): void {
    const { container } = this
    const stage = container === null ? null : { container, readBox: (plot: Plot) => this.readBox(plot) }

    for (const plot of this.plots.keys()) plot.setStage(stage)
  }

  /** A 3D plot needs more of its renderer; flat ones are drawn by either. */
  protected get wantedKind(): RendererKind {
    return this.rendererKind === 'depth' || [...this.plots.keys()].some(plot => plot.needsDepth) ? 'depth' : 'flat'
  }

  protected updateFrameLoop(): void {
    this.frameLoop.setCanDraw(this.renderer !== null && this.isVisible)
  }

  protected releaseGpu(): void {
    this.renderer?.release(this.element)
    this.renderer = null
    this.rendererKind = null
    this.updateFrameLoop()
    releaseRenderer(this)
  }

  /** Waits for the page's renderer, unless the canvas was detached meanwhile. */
  protected connect(): void {
    const { container } = this

    // Plots added right after the canvas was made say which renderer it needs
    queueMicrotask(() => {
      if (this.container === container && container !== null && this.renderer === null) this.acquire(container)
    })
  }

  protected acquire(container: HTMLElement): void {
    const kind = this.wantedKind

    this.rendererKind = kind
    acquireRenderer(this, { preference: this.backendPreference, kind }, this.onLost).then(
      renderer => {
        // A 3D plot was added meanwhile
        if (this.container === container && this.rendererKind !== kind) {
          releaseRenderer(this, kind)

          return
        }

        if (this.container !== container) {
          if (this.container === null) releaseRenderer(this)

          return
        }

        this.renderer = renderer
        this.updateFrameLoop()
        this.invalidate()
      },
      (error: unknown) => {
        console.error('PlotCanvas: neither WebGPU nor WebGL2 could start, so nothing is drawn. Check that the browser allows hardware acceleration.', error)
      },
    )
  }

  protected readonly onLost = (): void => {
    this.renderer = null
    this.updateFrameLoop()
    if (this.container !== null) this.connect()
  }

  protected readonly onVisibility = (entries: IntersectionObserverEntry[]): void => {
    this.isVisible = entries.at(-1)?.isIntersecting ?? true
    this.updateFrameLoop()
    if (this.isVisible && this.needsRender) this.invalidate()
  }

  /** Draws in the same frame the size changed: a canvas is empty after it is resized. */
  protected readonly onResize = (): void => {
    this.checkHeight()
    if (this.resize()) this.render()
  }

  /** Once the page was laid out: a container without a height shows nothing, with no other sign of why. */
  protected checkHeight(): void {
    const { container } = this

    if (this.hasCheckedHeight || container === null || container.clientWidth === 0) return

    this.hasCheckedHeight = true
    if (container.clientHeight === 0) {
      console.warn('PlotCanvas: its container is 0 pixels high, so nothing shows. Give it a height, such as `height: 300px`.', container)
    }
  }

  protected resize(): boolean {
    const { container } = this

    if (container === null) return false

    const { clientWidth: width, clientHeight: height } = container
    const pixelRatio = Math.min(globalThis.devicePixelRatio || 1, this.maximumPixelRatio)

    if (width === this.width && height === this.height && pixelRatio === this.pixelRatio) return false

    this.setSize(width, height, pixelRatio)
    this.invalidate()

    return true
  }

  protected setSize(width: number, height: number, pixelRatio: number): void {
    this.width = width
    this.height = height
    this.pixelRatio = pixelRatio
    this.camera.right = Math.max(1, width)
    this.camera.top = Math.max(1, height)
    this.camera.updateProjectionMatrix()
    for (const plot of this.plots.keys()) this.placePlot(plot)

    this.placeGrids()
  }

  /** On whole device pixels, so that lines of one pixel stay one pixel. */
  protected placePlot(plot: Plot): void {
    // The plots of a grid are placed together, before they are prepared
    if (isCell(plot.region)) return

    const box = this.readBox(plot)

    if (box.width <= 0 || box.height <= 0) return

    plot.setSize(box.width, box.height, this.pixelRatio)
    plot.position.set(box.left, this.height - box.top - box.height, 0)
  }

  /** Where a plot stands on the canvas, in CSS pixels from its top left: add `plot.toPixels` to place HTML over a value. */
  readBox(plot: Plot): { left: number; top: number; width: number; height: number } {
    const { cellPlacement, region } = plot

    if (cellPlacement !== null) return cellPlacement

    if (isCell(region)) return { left: 0, top: 0, width: 0, height: 0 }

    const { left = 0, top = 0, width = 1 - left, height = 1 - top } = region
    const snap = (pixels: number): number => Math.round(pixels * this.pixelRatio) / this.pixelRatio
    const startX = snap(left * this.width)
    const startY = snap(top * this.height)

    return { left: startX, top: startY, width: snap((left + width) * this.width) - startX, height: snap((top + height) * this.height) - startY }
  }

  protected readonly listPlots = (): { plot: Plot; left: number; top: number }[] =>
    [...this.plots.keys()].reverse().map(plot => {
      const { left, top } = this.readBox(plot)

      return { plot, left, top }
    })

  protected readonly findPlot = (x: number, y: number): { plot: Plot; left: number; top: number } | null => {
    for (const plot of [...this.plots.keys()].reverse()) {
      const { left, top, width, height } = this.readBox(plot)

      if (x >= left && x < left + width && y >= top && y < top + height) return { plot, left, top }
    }

    return null
  }

  protected readonly applyTheme = (): void => {
    if (this.container === null) return

    const { color, fontFamily } = getComputedStyle(this.container)

    const theme = { ink: color || '#000000', font: fontFamily || 'sans-serif', readColor: createColorReader(this.container) }

    for (const plot of this.plots.keys()) plot.setTheme(theme)
  }
}
