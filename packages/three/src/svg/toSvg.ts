import { Layers, type Material, type Object3D, type Scene } from 'three'

import { PlotMesh } from '../nodes/PlotMesh.js'
import { PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PictureStage, PlotCanvas } from '../PlotCanvas.js'
import type { SvgContext, SvgWriter } from './meshNumbers.js'
import { SvgDefinitions, type SvgColor, writeCircle, writeElement, writeNumber, writePaint, escapeText } from './svgText.js'
import { writeBars } from './writeBars.js'
import { writeAreas, writePolygons, writeShapes } from './writeFills.js'
import { writeRamps } from './writeRamps.js'
import { writeStrokes, writeWallLines } from './writeStrokes.js'
import { writeArrows, writeSymbols } from './writeSymbols.js'
import { writeTexts } from './writeTexts.js'

/** How `toSvg` writes a chart. */
export interface SvgOptions {
  /** How large the chart is laid out, in CSS pixels, 96 to an inch: 680 is 18 cm. One alone keeps the proportions. Default: as on the page. */
  width?: number
  height?: number
  /** Any CSS colour behind the chart. Default: none. */
  background?: string
  /** How sharp the parts that are pictures are, such as a heatmap: pixels per CSS pixel. Default: 3, about 300 per inch. */
  pictureRatio?: number
  /** A mark with more symbols or bars than this is a picture too, as programs open large files slowly. Default: 20,000. */
  maximumShapes?: number
  /** What the ids in the file start with. Give each its own when several are inside one page. Default: `'plotkit'`. */
  idPrefix?: string
}

/** Who writes what a material draws, by its name. A mesh with another one is drawn as a picture. */
const WRITERS: ReadonlyMap<string, SvgWriter> = new Map([
  ['plotkit-stroke', writeStrokes],
  ['plotkit-area', writeAreas],
  ['plotkit-box', writeBars],
  ['plotkit-point', writeSymbols],
  ['plotkit-polygon', writePolygons],
  ['plotkit-shapes', writeShapes],
  ['plotkit-arrow', writeArrows],
  ['plotkit-ramp', writeRamps],
  ['plotkit-text', writeTexts],
])

type Drawn = Object3D & { readonly material: Material }

const isBackdrop = ({ userData }: Object3D): boolean => userData['isBackdrop'] === true

/** What the GPU draws, in its order: lines on the walls of a 3D plot, solid things, then see-through ones. */
const listDrawn = (scene: Scene): Drawn[] => {
  const drawn: Drawn[] = []
  const rank = (object: Drawn): number => (isBackdrop(object) ? 0 : object.material.transparent ? 2 : 1)

  scene.traverseVisible(object => {
    if ('material' in object) drawn.push(object as Drawn)
  })

  return drawn.toSorted((first, second) => rank(first) - rank(second) || first.renderOrder - second.renderOrder || first.id - second.id)
}

/** A part of the file: written already, or things for the GPU to draw together. */
type SvgPart = string | Drawn[]

/** What only pictures can show goes in as few of them as the order allows; things in space hide each other, so they are always in one. */
const listParts = (drawn: readonly Drawn[], write: (object: Drawn) => string | null): SvgPart[] => {
  const parts: SvgPart[] = []
  const space: Drawn[] = []

  for (const object of drawn) {
    const written = write(object)
    const last = parts.at(-1)

    if (written !== null) {
      if (written !== '') parts.push(written)
    } else if (object instanceof PlotMesh3D) {
      if (space.length === 0) parts.push(space)

      space.push(object)
    } else if (typeof last === 'object') last.push(object)
    else parts.push([object])
  }

  return parts
}

/** Draws some things and nothing else. */
const drawAlone = ({ scene, drawPicture }: PictureStage, objects: readonly Drawn[]): string => {
  const none = new Layers()
  const hidden: [object: Object3D, layers: Layers][] = []

  none.disableAll()
  scene.traverse(object => {
    if (!('material' in object) || objects.includes(object as Drawn)) return

    hidden.push([object, object.layers])
    object.layers = none
  })

  try {
    return drawPicture(null).toDataURL('image/png')
  } finally {
    for (const [object, layers] of hidden) object.layers = layers
  }
}

/** The part of the plot that shows. Texts stand where they like. */
const writeClip = ({ clip, polar, surface }: PlotMesh, definitions: SvgDefinitions): string => {
  const area =
    polar.z > 0.5
      ? writeCircle(polar.x, polar.y, surface.w + 0.5)
      : writeElement('rect', { x: clip.x, y: clip.y, width: clip.z - clip.x, height: clip.w - clip.y })

  return definitions.add('clipPath', {}, area)
}

/** One mesh, where its plot stands. Null when it takes a picture. */
const writeMesh = (object: Drawn, height: number, context: SvgContext): string | null => {
  const isWall = isBackdrop(object)
  const writer = isWall ? writeWallLines : WRITERS.get(object.material.name)

  if (writer === undefined || !(object instanceof PlotMesh)) return null

  const content = writer(object, context)

  if (content === null || content === '') return content

  const { elements } = object.matrixWorld
  const [left, top] = [elements[12]!, height - elements[13]! - object.surface.x]
  const isText = object.material.name === 'plotkit-text'
  const fade = 1 - object.polar.w

  return writeElement(
    'g',
    {
      transform: left === 0 && top === 0 ? undefined : `translate(${writeNumber(left)} ${writeNumber(top)})`,
      'clip-path': isText || isWall ? undefined : writeClip(object, context.definitions),
      opacity: fade < 1 ? fade : undefined,
    },
    content,
  )
}

const writeBackground = (color: SvgColor, { width, height }: PictureStage): string => writeElement('rect', { width, height, ...writePaint('fill', color) })

/**
 * A chart as an SVG file, for print and for drawing programs. Lines, bars, symbols, shapes and axes are written as such, sharp at any size, and
 * texts can still be edited. What SVG has no shapes for is a picture inside it, drawn by the GPU: heatmaps, marks in space, or too many points.
 *
 * @example
 * ```ts
 * import { type PlotCanvas, toSvg } from '@plotkit/three'
 * const saveForPrint = (canvas: PlotCanvas) => {
 *   const link = document.createElement('a')
 *   link.href = URL.createObjectURL(new Blob([toSvg(canvas, { width: 680, background: 'white' })], { type: 'image/svg+xml' }))
 *   link.download = 'chart.svg'
 *   link.click()
 *   URL.revokeObjectURL(link.href)
 * }
 * ```
 */
export const toSvg = (canvas: PlotCanvas, options: SvgOptions = {}): string => {
  const { width, height, background, pictureRatio = 3, maximumShapes = 20_000, idPrefix = 'plotkit' } = options
  const size = { pixelRatio: pictureRatio, ...(width !== undefined && { width }), ...(height !== undefined && { height }) }
  const label = canvas.element.getAttribute('aria-label')

  return canvas.drawAt(size, stage => {
    const definitions = new SvgDefinitions(idPrefix)
    const parts = listParts(listDrawn(stage.scene), object => writeMesh(object, stage.height, { definitions, maximumShapes }))
    const box = { width: stage.width, height: stage.height }
    const content = parts.map(part => (typeof part === 'string' ? part : writeElement('image', { ...box, href: drawAlone(stage, part) })))

    return writeElement(
      'svg',
      { xmlns: NAMESPACE, ...box, viewBox: `0 0 ${writeNumber(box.width)} ${writeNumber(box.height)}`, role: 'img' },
      [
        label === null ? '' : `<title>${escapeText(label)}</title>`,
        definitions.write(),
        background === undefined ? '' : writeBackground(stage.readColor(background), stage),
        ...content,
      ].join(''),
    )
  })
}

/** A name, not a page: SVG files are known by it. */
const NAMESPACE = 'http://www.w3.org/2000/svg'
