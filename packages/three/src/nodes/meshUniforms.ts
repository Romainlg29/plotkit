import { Vector4 } from 'three'
import { uniform } from 'three/tsl'
import type { Node, UniformNode } from 'three/webgpu'

import type { PlotMesh } from './PlotMesh.js'

type VectorName = 'projection' | 'polar' | 'clip' | 'surface' | 'paint' | 'style' | 'detail' | 'valueRange'

/** A uniform that takes each mesh's own vector before that mesh is drawn. */
const readFromMesh = (name: VectorName): UniformNode<'vec4', Vector4> =>
  uniform(new Vector4()).onObjectUpdate(({ object }) => (object as unknown as PlotMesh)[name])

/**
 * The numbers of the `PlotMesh` being drawn, as shader nodes: read them in a material shared by every mesh.
 *
 * @example
 * ```ts
 * import { meshUniforms } from '@plotkit/three/nodes'
 * const halfWidth = meshUniforms.style.x
 * ```
 */
export const meshUniforms: Readonly<Record<VectorName, Node<'vec4'>>> = {
  projection: /* @__PURE__ */ readFromMesh('projection'),
  polar: /* @__PURE__ */ readFromMesh('polar'),
  clip: /* @__PURE__ */ readFromMesh('clip'),
  surface: /* @__PURE__ */ readFromMesh('surface'),
  paint: /* @__PURE__ */ readFromMesh('paint'),
  style: /* @__PURE__ */ readFromMesh('style'),
  detail: /* @__PURE__ */ readFromMesh('detail'),
  valueRange: /* @__PURE__ */ readFromMesh('valueRange'),
}
