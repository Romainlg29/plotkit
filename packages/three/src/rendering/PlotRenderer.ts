import { LinearSRGBColorSpace, NoToneMapping, type OrthographicCamera, type Scene, Vector2 } from 'three'
import { CanvasTarget, WebGPURenderer } from 'three/webgpu'

/** Which graphics API draws. `'webgl2'` is three.js' fallback where there is no WebGPU. */
export type PlotBackend = 'webgpu' | 'webgl2'

/** A canvas on the page, and its size in device pixels. @internal */
export interface PlotSurface {
  readonly canvas: HTMLCanvasElement
  readonly width: number
  readonly height: number
}

/**
 * The one renderer behind every plot canvas of a page: one device, one set of pipelines and textures, however many charts.
 * With WebGPU it draws straight into each canvas. A WebGL2 context belongs to one canvas and browsers allow about 16, so there
 * it draws into its own and copies the result.
 *
 * @internal
 */
export class PlotRenderer {
  readonly backend: PlotBackend
  readonly renderer: WebGPURenderer
  protected readonly targets = new WeakMap<HTMLCanvasElement, CanvasTarget>()
  protected readonly ownTarget: CanvasTarget

  constructor(renderer: WebGPURenderer, backend: PlotBackend) {
    this.renderer = renderer
    this.backend = backend
    this.ownTarget = renderer.getCanvasTarget()
  }

  render(scene: Scene, camera: OrthographicCamera, surface: PlotSurface): void {
    if (this.backend === 'webgpu') this.renderDirectly(scene, camera, surface)
    else this.renderAndCopy(scene, camera, surface)
  }

  /** Draws one picture over what a 2D canvas holds, and keeps nothing for it. */
  renderOnce(scene: Scene, camera: OrthographicCamera, picture: HTMLCanvasElement): void {
    const { width, height } = picture
    const { width: usualWidth, height: usualHeight } = this.renderer.domElement
    const canvas = document.createElement('canvas')

    this.render(scene, camera, { canvas, width, height })
    // At once: the browser clears a WebGPU canvas after this task
    picture.getContext('2d')?.drawImage(canvas, 0, 0)
    if (this.backend === 'webgpu') this.release(canvas)
    else if (usualWidth < width || usualHeight < height) this.ownTarget.setSize(Math.max(1, usualWidth), Math.max(1, usualHeight), false)
  }

  /** Frees what belongs to one canvas. */
  release(canvas: HTMLCanvasElement): void {
    const target = this.targets.get(canvas)

    if (target === undefined) return

    if (this.renderer.getCanvasTarget() === target) this.renderer.setCanvasTarget(this.ownTarget)

    target.dispose()
    this.targets.delete(canvas)
  }

  dispose(): void {
    this.renderer.setCanvasTarget(this.ownTarget)
    void this.renderer.dispose()
  }

  protected renderDirectly(scene: Scene, camera: OrthographicCamera, { canvas, width, height }: PlotSurface): void {
    let target = this.targets.get(canvas)

    if (target === undefined) {
      target = new CanvasTarget(canvas)
      this.targets.set(canvas, target)
    }

    if (this.renderer.getCanvasTarget() !== target) this.renderer.setCanvasTarget(target)

    if (canvas.width !== width || canvas.height !== height || target.getSize(size).x !== width || size.y !== height) target.setSize(width, height, false)

    this.renderer.render(scene, camera)
  }

  protected renderAndCopy(scene: Scene, camera: OrthographicCamera, { canvas, width, height }: PlotSurface): void {
    const { ownTarget, renderer } = this
    const source = renderer.domElement
    const context = canvas.getContext('2d')

    if (context === null) return

    // Growing only: a WebGL canvas is slow to resize
    if (source.width < width || source.height < height) ownTarget.setSize(Math.max(source.width, width), Math.max(source.height, height), false)

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    ownTarget.setViewport(0, 0, width, height)
    renderer.render(scene, camera)
    context.globalCompositeOperation = 'copy'
    context.drawImage(source, 0, 0, width, height, 0, 0, width, height)
  }
}

const size = new Vector2()

/**
 * What a canvas needs of its renderer: `'flat'` for marks that paint in order, `'depth'` for those of a 3D plot, which hide each other and
 * whose edges are smoothed with four samples per pixel.
 *
 * @internal
 */
export type RendererKind = 'flat' | 'depth'

const createPlotRenderer = async (backend: PlotBackend, kind: RendererKind): Promise<PlotRenderer> => {
  const canvas = document.createElement('canvas')

  canvas.width = 1
  canvas.height = 1
  // Edges of flat marks are smoothed in the shaders and they paint in order: neither samples nor depth are needed
  const hasDepth = kind === 'depth'
  const renderer = new WebGPURenderer({ canvas, alpha: true, antialias: hasDepth, depth: hasDepth, stencil: false, forceWebGL: backend === 'webgl2' })

  // Colours are written as sRGB, so three.js needs no second pass to convert them and blending matches the page's
  renderer.outputColorSpace = LinearSRGBColorSpace
  renderer.toneMapping = NoToneMapping
  renderer.setClearColor(0x000000, 0)
  await renderer.init()

  return new PlotRenderer(renderer, backend)
}

/** Long enough for a page to swap one chart for another without starting the GPU again. */
const RELEASE_DELAY_MILLISECONDS = 2000

/** Shares a renderer between those who hold it, and frees it a while after the last one lets go. */
class SharedRenderer {
  protected readonly backend: PlotBackend
  protected readonly kind: RendererKind
  protected readonly holders = new Map<object, () => void>()
  protected pending: Promise<PlotRenderer> | null = null
  protected releaseTimer: ReturnType<typeof setTimeout> | undefined

  constructor(backend: PlotBackend, kind: RendererKind) {
    this.backend = backend
    this.kind = kind
  }

  /** `onLost` runs when the device went away (a driver update, a sleeping laptop): ask again for another. */
  acquire(holder: object, onLost: () => void): Promise<PlotRenderer> {
    clearTimeout(this.releaseTimer)
    this.holders.set(holder, onLost)
    this.pending ??= this.create()

    return this.pending
  }

  release(holder: object): void {
    if (!this.holders.delete(holder) || this.holders.size > 0) return

    this.releaseTimer = setTimeout(() => {
      const { pending } = this

      this.pending = null
      void pending?.then(renderer => renderer.dispose())
    }, RELEASE_DELAY_MILLISECONDS)
  }

  protected async create(): Promise<PlotRenderer> {
    try {
      const created = await createPlotRenderer(this.backend, this.kind)

      created.renderer.onDeviceLost = () => this.replace()

      return created
    } catch (error) {
      this.pending = null

      throw error
    }
  }

  protected replace(): void {
    const listeners = [...this.holders.values()]

    this.pending = null
    for (const listener of listeners) listener()
  }
}

const createShared = (kind: RendererKind): Readonly<Record<PlotBackend, SharedRenderer>> => ({
  webgpu: new SharedRenderer('webgpu', kind),
  webgl2: new SharedRenderer('webgl2', kind),
})

const shared = { flat: /* @__PURE__ */ createShared('flat'), depth: /* @__PURE__ */ createShared('depth') } as const

const KINDS = ['flat', 'depth'] as const

let hasWebGpu: Promise<boolean> | null = null

const detectWebGpu = async (): Promise<boolean> => {
  if (typeof navigator === 'undefined' || navigator.gpu === undefined) return false

  try {
    return (await navigator.gpu.requestAdapter()) !== null
  } catch {
    return false
  }
}

/**
 * Asks for the page's renderer, on WebGPU unless there is none or WebGL2 is asked for. @internal
 * @example
 *
 * @internal
 */
export const acquireRenderer = async (
  holder: object,
  { preference, kind }: { preference: 'auto' | 'webgl2'; kind: RendererKind },
  onLost: () => void,
): Promise<PlotRenderer> => {
  if (preference === 'webgl2') return shared[kind].webgl2.acquire(holder, onLost)

  hasWebGpu ??= detectWebGpu()

  return shared[kind][(await hasWebGpu) ? 'webgpu' : 'webgl2'].acquire(holder, onLost)
}

/** @internal */
export const releaseRenderer = (holder: object, kind?: RendererKind): void => {
  for (const name of kind === undefined ? KINDS : [kind]) {
    shared[name].webgpu.release(holder)
    shared[name].webgl2.release(holder)
  }
}
