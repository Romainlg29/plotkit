/** Longer arrays are data, which count as new when they are another array, unless they hold names. */
const LONGEST_COMPARED = 4

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype

/**
 * Whether two values of an option say the same, so that `x={[0, 10]}` and `margin={{ left: 40 }}` written in place cost nothing.
 * @example
 *
 * @internal
 */
export const isSameOption = (left: unknown, right: unknown): boolean => {
  if (Object.is(left, right)) return true

  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length &&
      (left.length <= LONGEST_COMPARED || typeof left[0] === 'string') &&
      left.every((value, i) => isSameOption(value, right[i]))
    )
  }

  if (!isPlain(left) || !isPlain(right)) return false

  const keys = Object.keys(left)

  return keys.length === Object.keys(right).length && keys.every(key => key in right && isSameOption(left[key], right[key]))
}

/**
 * The options that changed between two renders, those left out set to undefined; null when all are the same.
 * @example
 *
 * @internal
 */
export const findChangedOptions = <Options extends object>(previous: Options, next: Options): Partial<Options> | null => {
  const changes: Partial<Options> = {}
  let hasChanged = false

  for (const key of new Set([...Object.keys(previous), ...Object.keys(next)]) as Set<string & keyof Options>) {
    if (isSameOption(previous[key], next[key])) continue

    changes[key] = next[key]
    hasChanged = true
  }

  return hasChanged ? changes : null
}
