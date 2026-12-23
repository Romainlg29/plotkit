import { ClampToEdgeWrapping, DataTexture, LinearFilter, RedFormat, UnsignedByteType } from 'three'
import type { NodeMaterial } from 'three/webgpu'

import { createTextMaterial } from '../materials/textMaterial.js'

/** A glyph drawn into the atlas: its box around the pen in CSS pixels, its place in the atlas, and how far the pen moves. */
export interface Glyph {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
  readonly atlasLeft: number
  readonly atlasTop: number
  readonly atlasRight: number
  readonly atlasBottom: number
  readonly advance: number
}

const SIZE = 1024
/** Empty pixels around a glyph, so that blending between pixels never reaches its neighbour. */
const PADDING = 1
/** Where there is no canvas to measure with (tests, a server), about an average letter. */
const FALLBACK_ADVANCE = 0.55

/** Letters that stand alone. Other scripts join or reorder them, so their text is drawn whole, as one glyph. */
const SEPARATE_LETTERS =
  /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Common}]*$/u

/**
 * Glyphs drawn by the browser at the exact size they show at, packed in one texture: text is as sharp as the page's, in any
 * of its fonts, with nothing to download. One atlas serves every plot at a pixel ratio.
 *
 * @internal
 */
export class GlyphAtlas {
  readonly texture = new DataTexture(new Uint8Array(SIZE * SIZE), SIZE, SIZE, RedFormat, UnsignedByteType)
  /** Grows when every glyph was dropped: text must be laid out again. */
  generation = 0
  protected readonly pixelRatio: number
  /** By font and size, then by letter. */
  protected readonly glyphs = new Map<string, Map<string, Glyph>>()
  protected readonly listeners = new Set<() => void>()
  protected context: CanvasRenderingContext2D | null | undefined
  protected penX = PADDING
  protected penY = PADDING
  protected rowHeight = 0
  protected sharedMaterial: NodeMaterial | null = null

  constructor(pixelRatio: number) {
    this.pixelRatio = pixelRatio
    this.texture.magFilter = LinearFilter
    this.texture.minFilter = LinearFilter
    this.texture.wrapS = ClampToEdgeWrapping
    this.texture.wrapT = ClampToEdgeWrapping
    this.texture.needsUpdate = true
    // A web font that arrives late replaces the glyphs of its stand-in
    if (typeof document !== 'undefined') document.fonts?.addEventListener('loadingdone', () => this.clear())
  }

  get material(): NodeMaterial {
    return (this.sharedMaterial ??= createTextMaterial(this.texture))
  }

  /** Calls `listener` when text must be laid out again. Returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)

    return () => this.listeners.delete(listener)
  }

  /** The pieces a text is drawn from: its letters, or the whole of it when they join. */
  splitText(text: string): Iterable<string> {
    return SEPARATE_LETTERS.test(text) ? text : [text]
  }

  /** How wide a text is, in CSS pixels. */
  measure(text: string, font: string, size: number): number {
    let width = 0

    for (const piece of this.splitText(text)) width += this.readGlyph(piece, font, size).advance

    return width
  }

  /** The glyph of a letter in a CSS font (`'600 Inter'` without the size), drawn the first time it is asked for. */
  readGlyph(text: string, font: string, size: number): Glyph {
    const key = `${size} ${font}`
    let letters = this.glyphs.get(key)

    if (letters === undefined) {
      letters = new Map()
      this.glyphs.set(key, letters)
    }

    let glyph = letters.get(text)

    if (glyph === undefined) {
      glyph = this.drawGlyph(text, font, size)
      // Making room may have dropped the map this letter belongs to
      this.glyphs.set(key, this.glyphs.get(key) ?? new Map<string, Glyph>())
      this.glyphs.get(key)!.set(text, glyph)
    }

    return glyph
  }

  clear(): void {
    this.glyphs.clear()
    this.texture.image.data!.fill(0)
    this.penX = PADDING
    this.penY = PADDING
    this.rowHeight = 0
    this.generation++
    this.texture.needsUpdate = true
    for (const listener of this.listeners) listener()
  }

  protected readContext(): CanvasRenderingContext2D | null {
    if (this.context === undefined) {
      this.context = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    }

    return this.context
  }

  protected drawGlyph(text: string, font: string, size: number): Glyph {
    const context = this.readContext()
    const ratio = this.pixelRatio
    const empty = { left: 0, top: 0, width: 0, height: 0, atlasLeft: 0, atlasTop: 0, atlasRight: 0, atlasBottom: 0 }

    if (context === null) return { ...empty, advance: text.length * size * FALLBACK_ADVANCE }

    const cssFont = insertSize(font, size * ratio)

    context.font = cssFont
    const metrics = context.measureText(text)
    const left = Math.floor(-metrics.actualBoundingBoxLeft) - PADDING
    const top = Math.floor(-metrics.actualBoundingBoxAscent) - PADDING
    const width = Math.min(SIZE - 2 * PADDING, Math.ceil(metrics.actualBoundingBoxRight) + PADDING - left)
    const height = Math.ceil(metrics.actualBoundingBoxDescent) + PADDING - top
    const advance = metrics.width / ratio

    if (!(width > 2 * PADDING) || !(height > 2 * PADDING) || !this.findRoom(width, height)) return { ...empty, advance }

    const { canvas } = context

    // Resizing also resets the context
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width)
      canvas.height = Math.max(canvas.height, height)
    }

    context.clearRect(0, 0, width, height)
    context.font = cssFont
    context.fillStyle = '#ffffff'
    context.fillText(text, -left, -top)
    this.copyAlpha(context.getImageData(0, 0, width, height).data, width, height)
    const glyph = {
      left: left / ratio,
      top: top / ratio,
      width: width / ratio,
      height: height / ratio,
      atlasLeft: this.penX / SIZE,
      atlasTop: this.penY / SIZE,
      atlasRight: (this.penX + width) / SIZE,
      atlasBottom: (this.penY + height) / SIZE,
      advance,
    }

    this.penX += width + PADDING
    this.rowHeight = Math.max(this.rowHeight, height)

    return glyph
  }

  protected copyAlpha(pixels: Uint8ClampedArray, width: number, height: number): void {
    const target = this.texture.image.data!

    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        target[(this.penY + row) * SIZE + this.penX + column] = pixels[(row * width + column) * 4 + 3]!
      }
    }

    this.texture.needsUpdate = true
  }

  /** Moves the pen to a free place, in rows from the top, starting over when the atlas is full. */
  protected findRoom(width: number, height: number): boolean {
    if (height > SIZE / 2) return false

    if (this.penX + width + PADDING > SIZE) {
      this.penX = PADDING
      this.penY += this.rowHeight + PADDING
      this.rowHeight = 0
    }

    if (this.penY + height + PADDING > SIZE) this.clear()

    return true
  }
}

/** Puts the size where CSS wants it: after the weight and before the family. */
const insertSize = (font: string, pixels: number): string => {
  const [, weight = '', family = font] = /^(\d{3} )?(.*)$/s.exec(font) ?? []

  return `${weight}${pixels}px ${family}`
}

const atlases = new Map<number, GlyphAtlas>()

/**
 * The atlas every plot at `pixelRatio` shares. @internal
 * @example
 *
 * @internal
 */
export const readAtlas = (pixelRatio: number): GlyphAtlas => {
  let atlas = atlases.get(pixelRatio)

  if (atlas === undefined) {
    atlas = new GlyphAtlas(pixelRatio)
    atlases.set(pixelRatio, atlas)
  }

  return atlas
}
