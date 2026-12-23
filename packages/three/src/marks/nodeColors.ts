import { categoryColors, type ListedNode } from '@plotkit/core'

/**
 * The colour of each node of a tree: its own, that of its parent, or one of `fills` for each branch of the root.
 * @example
 *
 * @internal
 */
export const readNodeColors = (nodes: readonly ListedNode[], fills: readonly string[] = categoryColors, rootColor = '#64748b'): string[] => {
  const colors: string[] = []

  for (const { node, depth, parent, branch } of nodes) {
    if (depth === 0) colors.push(node.color ?? rootColor)
    else colors.push(node.color ?? (depth === 1 ? (fills[branch % fills.length] ?? rootColor) : colors[parent]!))
  }

  return colors
}
