/** Something that links go between. */
export interface LinkedNode {
  readonly name: string
  /** Any CSS colour. */
  readonly color?: string
}

/** A link from a node to another, each by its name or its number in the list. */
export interface NodeLink {
  readonly from: string | number
  readonly to: string | number
  /** How much goes along it, or how strong it is. Default: 1. */
  readonly value?: number
}

/** A link by the numbers of its nodes. */
export interface ResolvedLink {
  readonly from: number
  readonly to: number
  readonly value: number
}

/**
 * Links by the numbers of the nodes they name, for a layout or a mark of your own.
 *
 * @example
 * ```ts
 * import { resolveLinks } from '@plotkit/core'
 * const [link] = resolveLinks([{ name: 'Ada' }, { name: 'Alan' }], [{ from: 'Ada', to: 'Alan' }])
 * console.log(link) // { from: 0, to: 1, value: 1 }
 * ```
 */
export const resolveLinks = (nodes: readonly { readonly name: string }[], links: readonly NodeLink[]): ResolvedLink[] => {
  const numbers = new Map(nodes.map(({ name }, i) => [name, i]))
  const find = (end: string | number): number => {
    const index = typeof end === 'number' ? end : numbers.get(end)

    if (index === undefined || nodes[index] === undefined) throw new Error(`A link names "${end}", which is not a node. Add it to nodes, or correct the link.`)

    return index
  }

  return links.map(({ from, to, value = 1 }) => ({ from: find(from), to: find(to), value: Math.max(value, 0) }))
}
