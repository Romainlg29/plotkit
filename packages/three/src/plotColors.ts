import { parseColor } from '@plotkit/core'

import type { ColorReader } from './PlotFrame.js'

const VARIABLE = /^var\(\s*(--[^,)\s]+)\s*(?:,\s*(.+))?\)$/s

/**
 * Reads colours as they mean on an element of the page, or on its root: CSS variables have no value anywhere else. It keeps
 * what it read, so make another when the theme changed.
 *
 * @internal
 */
export const createColorReader = (element?: Element): ColorReader => {
  const variables = new Map<string, string>()
  let style: CSSStyleDeclaration | null = null

  const readVariable = (text: string): string => {
    const [, name = '', fallback = ''] = VARIABLE.exec(text) ?? []
    const place = element ?? (typeof document === 'undefined' ? null : document.documentElement)

    if (name === '' || place === null) return text

    style ??= getComputedStyle(place)

    return style.getPropertyValue(name).trim() || fallback || text
  }

  return color => {
    if (!color.startsWith('var(')) return parseColor(color)

    let value = variables.get(color)

    if (value === undefined) {
      value = readVariable(color)
      // A fallback can be a variable too
      if (value !== color && value.startsWith('var(')) value = readVariable(value)

      variables.set(color, value)
    }

    if (value.startsWith('var(')) {
      throw new Error(`plotkit: ${color} has no value on the chart's container. Define it there or above, or give a fallback: var(--name, #38bdf8).`)
    }

    return parseColor(value)
  }
}
