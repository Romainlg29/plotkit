import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry } from 'three'

/** One value per instance: 1 to 4 floats, or a colour in four bytes. Its name is the shader attribute's. */
export interface InstanceField {
  readonly name: string
  readonly kind: 'float' | 'vec2' | 'vec3' | 'vec4' | 'color'
}

/** What is drawn once per instance: corners, three numbers each, and the triangles between them. */
export interface InstanceShape {
  readonly positions: readonly number[]
  readonly triangles: readonly number[]
  /** The way each corner faces, three numbers each. */
  readonly normals?: readonly number[]
}

const QUAD: InstanceShape = { positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], triangles: [0, 1, 2, 0, 2, 3] }

const COMPONENTS = { float: 1, vec2: 2, vec3: 3, vec4: 4, color: 4 } as const

const SMALLEST_CAPACITY = 16
/** Parts waiting for a frame that never comes, such as a chart out of view, are sent as one past this many. */
const MOST_PENDING_PARTS = 8

/**
 * The geometry of an instanced quad, or of another shape: its corners from -1 to 1 in `position`, and arrays with a value per instance to write
 * to. The arrays only grow, and `commit` sends the GPU no more than what is used.
 *
 * @example
 * ```ts
 * import { InstanceBuffers } from '@plotkit/three/nodes'
 * const buffers = new InstanceBuffers([{ name: 'center', kind: 'vec2' }])
 * buffers.reserve(2)
 * buffers.floats('center').set([0, 0, 10, 10])
 * buffers.commit(2)
 * ```
 */
export class InstanceBuffers {
  /** Another one after `reserve` had to grow: a renderer keeps no array it can enlarge. */
  geometry: InstancedBufferGeometry
  protected capacity = SMALLEST_CAPACITY
  protected readonly fields: readonly InstanceField[]
  protected readonly shape: InstanceShape

  constructor(fields: readonly InstanceField[], shape: InstanceShape = QUAD) {
    this.fields = fields
    this.shape = shape
    this.geometry = this.createGeometry()
  }

  /** Makes room for `count` instances. Returns whether the geometry was replaced, with what it held lost. */
  reserve(count: number): boolean {
    if (count <= this.capacity) return false

    this.capacity = 2 ** Math.ceil(Math.log2(count))
    this.geometry.dispose()
    this.geometry = this.createGeometry()

    return true
  }

  /** The array of a float field. */
  floats(name: string): Float32Array {
    return this.geometry.getAttribute(name).array as Float32Array
  }

  /** The array of a colour field: red, green, blue and alpha from 0 to 255. */
  colors(name: string): Uint8Array {
    return this.geometry.getAttribute(name).array as Uint8Array
  }

  /** Draws the first `count` instances, and sends the fields named (every one by default) to the GPU. */
  commit(count: number, names?: readonly string[]): void {
    this.geometry.instanceCount = count
    if (count === 0) return

    for (const { name, kind } of this.fields) {
      if (names !== undefined && !names.includes(name)) continue

      const attribute = this.geometry.getAttribute(name) as InstancedBufferAttribute

      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, count * COMPONENTS[kind])
      attribute.needsUpdate = true
    }
  }

  /** Draws the first `count` instances, and sends the GPU only `length` of them from `start`, with the parts still waiting. */
  commitPart(count: number, start: number, length: number, names?: readonly string[]): void {
    this.geometry.instanceCount = count
    if (length === 0) return

    for (const { name, kind } of this.fields) {
      if (names !== undefined && !names.includes(name)) continue

      const attribute = this.geometry.getAttribute(name) as InstancedBufferAttribute

      if (attribute.updateRanges.length >= MOST_PENDING_PARTS) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, count * COMPONENTS[kind])
      } else attribute.addUpdateRange(start * COMPONENTS[kind], length * COMPONENTS[kind])

      attribute.needsUpdate = true
    }
  }

  dispose(): void {
    this.geometry.dispose()
  }

  protected createGeometry(): InstancedBufferGeometry {
    const geometry = new InstancedBufferGeometry()

    const { positions, triangles, normals } = this.shape

    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    if (normals !== undefined) geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))

    geometry.setIndex([...triangles])
    geometry.instanceCount = 0
    for (const { name, kind } of this.fields) {
      const length = this.capacity * COMPONENTS[kind]

      geometry.setAttribute(
        name,
        kind === 'color'
          ? new InstancedBufferAttribute(new Uint8Array(length).fill(255), 4, true)
          : new InstancedBufferAttribute(new Float32Array(length), COMPONENTS[kind]),
      )
    }

    return geometry
  }
}
