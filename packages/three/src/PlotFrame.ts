import type { AxisView, ColorChannels } from '@plotkit/core'

import type { CellPlacement } from './PlotGrid.js'
import type { SpaceProjection } from './SpaceProjection.js'

/** Where a polar plot turns around, in pixels from the plot's top left. Angles grow clockwise on screen, from the right. */
export interface PolarFrame {
  readonly centerX: number
  readonly centerY: number
  readonly innerRadius: number
  readonly outerRadius: number
  /** The angle at the start of the x view, and how far the whole view turns (negative for anticlockwise). */
  readonly startRadians: number
  readonly sweepRadians: number
}

/** Reads a CSS colour as the plot's place on the page does: `var(--accent)` is a colour too. */
export type ColorReader = (color: string) => ColorChannels

/** What a mark draws itself with: the plot's size, the area its data goes in and its views, as they are this frame. */
export interface PlotFrame {
  /** The plot's whole size, in CSS pixels (its own units, inside a scene). */
  readonly width: number
  readonly height: number
  /** The area data is drawn in, in pixels from the top left. */
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  /** Device pixels per pixel. */
  readonly pixelRatio: number
  readonly x: AxisView
  readonly y: AxisView
  /** Its place in a `PlotGrid`, whose axes stand on the outside. Null for a plot in none. */
  readonly cell: CellPlacement | null
  /** Null for a cartesian plot. */
  readonly polar: PolarFrame | null
  /** The colour of axes, grids and text that name no other. */
  readonly ink: string
  /** The CSS font family of text that names no other. */
  readonly font: string
  /** Another function after the page's theme changed. */
  readonly readColor: ColorReader
  /** Whether the renderer turns linear light into sRGB after the plot is drawn, as a three.js scene's does. */
  readonly linearOutput: boolean
}

/** What a mark of a 3D plot draws itself with: the same, with a third view and where the plot is seen from. */
export interface PlotFrame3D extends PlotFrame {
  readonly z: AxisView
  readonly space: SpaceProjection
}

/** Room around a plot's area for axes and titles, in pixels. */
export interface PlotMargin {
  top: number
  right: number
  bottom: number
  left: number
}
