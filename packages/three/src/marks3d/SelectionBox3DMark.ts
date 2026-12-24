import { BoxShape, type Direction, type Domain, Interaction, type InteractionAxes, type InteractionDrag, type InteractionPoint } from '@plotkit/core'

import type { MarkOptions } from '../marks/Mark.js'
import { readBar3DMaterial } from '../materials/bar3DMaterial.js'
import { readHandle3DMaterial } from '../materials/point3DMaterial.js'
import { InstanceBuffers } from '../nodes/InstanceBuffers.js'
import { applyBox, PlotMesh3D } from '../nodes/PlotMesh3D.js'
import type { PlotFrame3D } from '../PlotFrame.js'
import { type BoxPart, dragBox, findBoxPart, type FractionBox, isInFront, listHandles } from './boxDrag.js'
import { createCube } from './createCube.js'
import { Mark3D } from './Mark3D.js'
import { StrokeMesh3D } from './StrokeMesh3D.js'

/** A part of space: a range along each axis. */
export interface SelectionBox {
  readonly x: Domain
  readonly y: Domain
  readonly z: Domain
}

/** The options of a `SelectionBox3DMark`. */
export interface SelectionBox3DMarkOptions extends MarkOptions, Partial<SelectionBox> {
  /** Called at every move, with the box: give it to the `selectedBox` of a scatter, or to a `BoxShape` for `findInside`. */
  onChange?: (box: SelectionBox) => void
  /** Called when it is let go, for what is too slow to do at every move. */
  onChangeEnd?: (box: SelectionBox) => void
  /** The colour of its faces. Default: the plot's ink. */
  fill?: string
  /** That of its faces. Default: 0.08. */
  opacity?: number
  /** The colour of its edges and handles. Default: the plot's ink. */
  stroke?: string
  /** That of the handles, in pixels. Default: 5. */
  handleRadius?: number
}

/** How far from a handle a press still takes it, in pixels: a finger hides what it points at. */
const REACH = { mouse: 10, touch: 24 } as const
/** How much smaller handles are that are seen through the box. */
const SIZE_BEHIND = 0.6
const AXES = ['x', 'y', 'z'] as const
/** The highest and lowest number a filter leaves in, for a mesh without one. */
const ANY_VALUE = 1e38

/** The two corners of the box at the ends of its twelve edges: 0 for the lowest side of an axis, 1 for the highest. */
const EDGES = [0, 1, 2].flatMap(axis =>
  [0, 1, 2, 3].map(sides => {
    const start = [0, 0, 0]

    start[(axis + 1) % 3] = sides & 1
    start[(axis + 2) % 3] = sides >> 1

    return [start, start.map((side, i) => (i === axis ? 1 : side))] as const
  }),
)

/** Drags a side or the whole of the box of a mark. */
class DragBox extends Interaction {
  protected readonly mark: SelectionBox3DMark

  constructor(mark: SelectionBox3DMark) {
    super()
    this.mark = mark
  }

  override get touchAxes(): InteractionAxes {
    return 'both'
  }

  override drag(event: PointerEvent, point: InteractionPoint): InteractionDrag | null {
    return event.button === 0 ? this.mark.startDrag(point, event.pointerType === 'touch' ? REACH.touch : REACH.mouse) : null
  }

  override readCursor(point: InteractionPoint): string | null {
    const part = this.mark.findPartAt(point, REACH.mouse)

    if (part === null) return null

    return part.kind === 'side' ? 'grab' : 'move'
  }
}

/**
 * A box in a 3D plot to drag and resize: a handle moves its side, and a face slides the box along itself. Beside it, a drag still turns
 * the plot: as every interaction does, it replaces the default ones, so add those after it.
 *
 * @example
 * ```ts
 * import { Plot3D, Scatter3DMark, SelectionBox3DMark } from '@plotkit/three'
 * const points = new Scatter3DMark({ data: { x: [1, 5, 9], y: [2, 5, 8], z: [3, 5, 7] } })
 * const plot = new Plot3D().add(points)
 * const box = new SelectionBox3DMark({ x: [4, 6], y: [4, 6], z: [4, 6], onChange: selectedBox => points.setOptions({ selectedBox }) })
 * plot.add(box, ...plot.createInteractions())
 * console.log(points.series.findInside(box.shape)) // [1]
 * ```
 */
export class SelectionBox3DMark extends Mark3D<SelectionBox3DMarkOptions> {
  protected readonly interaction = new DragBox(this)
  protected readonly faceBuffers = new InstanceBuffers(
    [
      { name: 'bar', kind: 'vec4' },
      { name: 'color', kind: 'color' },
    ],
    createCube(),
  )

  protected readonly handleBuffers = new InstanceBuffers([
    { name: 'center', kind: 'vec3' },
    { name: 'size', kind: 'float' },
    { name: 'color', kind: 'color' },
    { name: 'value', kind: 'float' },
  ])

  protected readonly faces = new PlotMesh3D(this.faceBuffers.geometry, readBar3DMaterial(false))
  protected readonly edges = new StrokeMesh3D()
  protected readonly handles = new PlotMesh3D(this.handleBuffers.geometry, readHandle3DMaterial())
  protected frame: PlotFrame3D | null = null

  constructor(options: SelectionBox3DMarkOptions = {}) {
    super(options)
    this.add(this.faces, this.edges, this.handles)
  }

  /** The box, for the `findInside` of a series: all of an axis it was given no range for. */
  get shape(): BoxShape {
    const { x, y, z } = this.options

    return new BoxShape({ ...(x && { x }), ...(y && { y }), ...(z && { z }) })
  }

  override get interactions(): readonly Interaction[] {
    return [this.interaction]
  }

  override dispose(): void {
    super.dispose()
    this.faceBuffers.dispose()
    this.handleBuffers.dispose()
    this.edges.dispose()
  }

  /** What of the box is at a point of the canvas. @internal */
  findPartAt({ area, x, y }: InteractionPoint, reach: number): BoxPart | null {
    const { frame } = this

    if (frame === null || !this.visible) return null

    return findBoxPart(this.readBox(frame), frame.space, { x: x - area.left + frame.left, y: y - area.top + frame.top, reach })
  }

  /** @internal */
  startDrag(point: InteractionPoint, reach: number): InteractionDrag | null {
    const { frame, options } = this
    const part = this.findPartAt(point, reach)

    if (frame === null || part === null) return null

    const { area, x: startX, y: startY } = point
    const before = this.readBox(frame)
    const from = [startX - area.left + frame.left, startY - area.top + frame.top] as const
    const { space } = frame

    return {
      move: (xPixels, yPixels) => {
        const to = [xPixels - area.left + frame.left, yPixels - area.top + frame.top] as const

        this.takeBox(dragBox(before, part, { space, from, to }), frame)
      },
      end: () => this.options.onChangeEnd?.(this.readSelection(frame)),
      cancel: () => {
        const { x, y, z } = options

        this.setOptions({ x, y, z } as Partial<SelectionBox3DMarkOptions>)
        this.options.onChange?.(this.readSelection(frame))
      },
    }
  }

  protected override draw(frame: PlotFrame3D): void {
    const box = this.readBox(frame)
    const [low, high] = box
    const handles = listHandles(box)
    const { fill = frame.ink, stroke = frame.ink, opacity = 0.08, handleRadius = 5 } = this.options
    const isShown = low.every((value, axis) => value <= 1 && high[axis]! >= 0)

    this.frame = frame
    for (const mesh of [this.faces, this.edges, this.handles]) mesh.visible = isShown

    if (!isShown) return

    this.writeFaces([low.map(value => Math.max(0, value)) as unknown as Direction, high.map(value => Math.min(1, value)) as unknown as Direction])
    this.edges.writeSeparateLines(EDGES.flatMap(ends => ends.flatMap(sides => sides.map((side, axis) => box[side as 0 | 1][axis as 0 | 1 | 2]))))
    this.edges.setStyle({ stroke, width: 1.5 }, frame, true)
    this.handleBuffers.floats('center').set(handles.flatMap(({ at }) => at))
    this.handleBuffers.floats('size').set(handles.map(handle => (isInFront(handle, frame.space) ? 1 : SIZE_BEHIND)))
    this.handleBuffers.commit(6)

    applyBox(this.faces, frame)
    applyBox(this.edges, frame)
    applyBox(this.handles, frame)
    this.paint(this.faces, frame.readColor(fill), opacity)
    this.paint(this.handles, frame.readColor(stroke), 1)
    this.handles.style.set(handleRadius, 0, 0, 1)
    this.handles.valueRange.set(0, 0, -ANY_VALUE, ANY_VALUE)
  }

  protected paint(mesh: PlotMesh3D, [red, green, blue, alpha]: readonly [number, number, number, number], opacity: number): void {
    mesh.paint.set(red, green, blue, alpha * opacity)
  }

  protected writeFaces([low, high]: FractionBox): void {
    this.faceBuffers.floats('bar').set([(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2], high[2]])
    this.faceBuffers.commit(1)
    this.faces.style.set((high[0] - low[0]) / 2, (high[1] - low[1]) / 2, 0, 0)
  }

  /** Where it is in the views: all of an axis it was given no range for. */
  protected readBox(frame: PlotFrame3D): FractionBox {
    const ranges = AXES.map(axis => {
      const range = this.options[axis]
      const [first, last] = range === undefined ? [0, 1] : [frame[axis].toFraction(range[0]), frame[axis].toFraction(range[1])]

      return [Math.min(first, last), Math.max(first, last)] as const
    })

    return [ranges.map(([low]) => low) as unknown as Direction, ranges.map(([, high]) => high) as unknown as Direction]
  }

  protected readSelection(frame: PlotFrame3D): SelectionBox {
    const [x, y, z] = AXES.map(axis => this.options[axis] ?? readDomain(frame, axis, [0, 1])) as [Domain, Domain, Domain]

    return { x, y, z }
  }

  /** Takes the sides that moved, and leaves the others exactly as they were given. */
  protected takeBox([low, high]: FractionBox, frame: PlotFrame3D): void {
    const [lowBefore, highBefore] = this.readBox(frame)
    const moved: Partial<Record<'x' | 'y' | 'z', Domain>> = {}

    for (const [i, axis] of AXES.entries()) {
      if (low[i] !== lowBefore[i as 0] || high[i] !== highBefore[i as 0]) moved[axis] = readDomain(frame, axis, [low[i]!, high[i]!])
    }

    if (Object.keys(moved).length === 0) return

    this.setOptions(moved)
    this.options.onChange?.(this.readSelection(frame))
  }
}

/** From the lowest value to the highest, whichever way the axis goes. */
const readDomain = (frame: PlotFrame3D, axis: 'x' | 'y' | 'z', [low, high]: Domain): Domain => {
  const ends = [frame[axis].fromFraction(low), frame[axis].fromFraction(high)] as const

  return [Math.min(...ends), Math.max(...ends)]
}
