import { applyPixelFrame } from '../nodes/applyFrame.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { PlotMesh } from '../nodes/PlotMesh.js'
import type { PlotFrame } from '../PlotFrame.js'
import { readAtlas, type GlyphAtlas } from './GlyphAtlas.js'

/** Which part of a text sits on its point, across. */
export type TextAlign = 'left' | 'center' | 'right'

/** Which part of a text sits on its point, from top to bottom. */
export type TextBaseline = 'top' | 'middle' | 'alphabetic' | 'bottom'

/** How a text looks, and how it sits on its point. */
export interface TextStyle {
  /** In pixels. Default: 12. */
  size?: number
  /** Default: the plot's font. */
  font?: string
  /** From 100 to 900. Default: 400. */
  weight?: number
  /** Any CSS colour. Default: the plot's ink. */
  color?: string
  /** Default: 1. */
  opacity?: number
  /** Default: `'center'`. */
  align?: TextAlign
  /** Default: `'middle'`. */
  baseline?: TextBaseline
  /** Clockwise. Default: 0. */
  angleDegrees?: number
}

/** A text at a point in pixels from the plot's top left. */
export interface PlacedText extends TextStyle {
  text: string
  x: number
  y: number
}

/** The height of a capital letter, as a part of the size: near enough for every common font. */
const CAPITAL_HEIGHT = 0.72
const DESCENT = 0.2

/** How far below its point a text's baseline is, as a part of its size. @internal */
export const BASELINE_OFFSETS = { top: CAPITAL_HEIGHT, middle: CAPITAL_HEIGHT / 2, alphabetic: 0, bottom: -DESCENT } as const
const RADIANS_PER_DEGREE = Math.PI / 180
const ALIGN_OFFSETS = { left: 0, center: -0.5, right: -1 } as const

/**
 * Any number of texts in one draw. @internal
 * @example
 *
 * @internal
 */
export class TextMesh extends PlotMesh {
  protected readonly buffers: InstanceBuffers
  protected atlas: GlyphAtlas
  /** What it shows, and the frame that has their default style, for an export. */
  protected shown: { readonly texts: readonly PlacedText[]; readonly frame: PlotFrame } | null = null
  protected generation = -1
  protected glyphCount = 0

  constructor() {
    const buffers = new InstanceBuffers([
      { name: 'anchor', kind: 'vec2' },
      { name: 'box', kind: 'vec4' },
      { name: 'glyph', kind: 'vec4' },
      { name: 'angle', kind: 'float' },
      { name: 'color', kind: 'color' },
    ])
    const atlas = readAtlas(1)

    super(buffers.geometry, atlas.material)
    this.buffers = buffers
    this.atlas = atlas
  }

  /** @internal */
  get content(): { readonly texts: readonly PlacedText[]; readonly frame: PlotFrame } | null {
    return this.shown
  }

  /** Shows `texts` in place of what was there. */
  write(texts: readonly PlacedText[], frame: PlotFrame): void {
    this.atlas = readAtlas(frame.pixelRatio)
    this.material = this.atlas.material
    this.shown = { texts, frame }
    applyPixelFrame(this, frame)
    // A glyph that did not fit empties the atlas, and those written before it with it: once more, they are all there
    for (let attempt = 0; attempt < 2; attempt++) {
      this.generation = this.atlas.generation
      this.layOut(texts, frame)
      if (this.generation === this.atlas.generation) return
    }
  }

  override dispose(): void {
    this.buffers.dispose()
  }

  protected layOut(texts: readonly PlacedText[], frame: PlotFrame): void {
    let capacity = 0

    for (const { text } of texts) capacity += text.length

    this.buffers.reserve(capacity)
    this.geometry = this.buffers.geometry
    this.glyphCount = 0
    for (const text of texts) this.layOutText(text, frame)

    this.buffers.commit(this.glyphCount)
    this.visible = this.glyphCount > 0
  }

  protected layOutText(placed: PlacedText, frame: PlotFrame): void {
    const { text, size = 12, weight, align = 'center', baseline = 'middle', angleDegrees = 0, color = frame.ink, opacity = 1 } = placed
    const family = placed.font ?? frame.font
    const font = weight === undefined ? family : `${weight} ${family}`
    const ratio = frame.pixelRatio
    // On whole device pixels: a glyph is drawn at the size it shows, so it must not fall between two
    const anchorX = Math.round(placed.x * ratio) / ratio
    const anchorY = Math.round(placed.y * ratio) / ratio
    const offsetY = Math.round(BASELINE_OFFSETS[baseline] * size * ratio) / ratio
    const [red, green, blue, alpha] = frame.readColor(color)
    let penX = ALIGN_OFFSETS[align] * this.atlas.measure(text, font, size)

    for (const piece of this.atlas.splitText(text)) {
      const glyph = this.atlas.readGlyph(piece, font, size)

      if (glyph.width > 0) {
        const i = this.glyphCount++
        const left = Math.round(penX * ratio) / ratio + glyph.left
        const top = offsetY + glyph.top

        this.buffers.floats('anchor').set([anchorX, anchorY], i * 2)
        this.buffers.floats('box').set([left, top, left + glyph.width, top + glyph.height], i * 4)
        this.buffers.floats('glyph').set([glyph.atlasLeft, glyph.atlasTop, glyph.atlasRight, glyph.atlasBottom], i * 4)
        this.buffers.floats('angle')[i] = angleDegrees * RADIANS_PER_DEGREE
        this.buffers.colors('color').set([red * 255, green * 255, blue * 255, alpha * opacity * 255], i * 4)
      }

      penX += glyph.advance
    }
  }
}
