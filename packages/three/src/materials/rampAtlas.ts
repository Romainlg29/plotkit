import { type ColorRamp, createRampTable } from '@plotkit/core'
import { DataTexture } from 'three'
import { clamp, int, ivec2, textureLoad } from 'three/tsl'
import type { Node } from 'three/webgpu'

const COLORS = 256
/** Past this many different ramps on one page, the one asked for longest ago gives up its row. */
const ROWS = 128

let texture: DataTexture | null = null
/** The row of each ramp by its colours, the one asked for longest ago first. */
const rows = new Map<string, number>()

const readTexture = (): DataTexture => (texture ??= new DataTexture(new Uint8Array(COLORS * ROWS * 4), COLORS, ROWS))

/**
 * The row of a ramp in the texture every mark of the page shares, so that marks of different ramps keep one material.
 * @example
 *
 * @internal
 */
export const readRampRow = (ramp: ColorRamp): number => {
  const name = ramp.join()
  let row = rows.get(name)

  if (row === undefined) {
    const [oldest] = rows

    row = rows.size < ROWS || oldest === undefined ? rows.size : oldest[1]
    if (rows.size >= ROWS && oldest !== undefined) rows.delete(oldest[0])

    const target = readTexture()

    target.image.data!.set(createRampTable(ramp, COLORS), row * COLORS * 4)
    target.needsUpdate = true
  } else rows.delete(name)

  rows.set(name, row)

  return row
}

/**
 * The colour of a ramp, `level` going from 0 for its first to 1 for its last.
 * @example
 *
 * @internal
 */
export const readRampColor = (row: Node<'float'>, level: Node<'float'>): Node<'vec4'> =>
  textureLoad(
    readTexture(),
    ivec2(
      int(
        clamp(level, 0, 1)
          .mul(COLORS - 1)
          .add(0.5),
      ),
      int(row.add(0.5)),
    ),
  )

/**
 * The same on the CPU, from 0 to 1 per channel, for an export.
 *
 * @internal
 */
export const readRampColorAt = (row: number, level: number): readonly [number, number, number, number] => {
  const column = Math.floor(Math.min(1, Math.max(0, level)) * (COLORS - 1) + 0.5)
  const colors = readTexture().image.data!.subarray((row * COLORS + column) * 4)

  return [colors[0]! / 255, colors[1]! / 255, colors[2]! / 255, colors[3]! / 255]
}
