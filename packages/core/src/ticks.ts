/** The values to mark on an axis, in ascending order, and how to write each. */
export interface Ticks {
  readonly values: readonly number[]
  format(value: number): string
}

const MINUS_SIGN = '\u2212'

const withMinusSign = (text: string): string => (text.startsWith('-') ? `${MINUS_SIGN}${text.slice(1)}` : text)

/** The round step (1, 2 or 5 times a power of ten) closest to `rawStep`. */
const roundStep = (rawStep: number): number => {
  const power = 10 ** Math.floor(Math.log10(rawStep))
  const ratio = rawStep / power

  // The geometric means between 1, 2, 5 and 10
  if (ratio < Math.SQRT2) return power

  if (ratio < Math.sqrt(10)) return 2 * power

  if (ratio < Math.sqrt(50)) return 5 * power

  return 10 * power
}

const formatWithStep = (value: number, step: number): string => {
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9))

  if (decimals > 9 || Math.abs(value) >= 1e15) return withMinusSign(value.toExponential(2))

  // Rounded first, so that -0.0000001 is not written "-0"
  const rounded = Number(value.toFixed(decimals))

  return withMinusSign((rounded === 0 ? 0 : rounded).toFixed(decimals))
}

const NO_TICKS: Ticks = { values: [], format: String }

/**
 * Round values (steps of 1, 2 or 5 times a power of ten) between two values, with as many decimals as the step needs.
 *
 * @example
 * ```ts
 * import { linearTicks } from '@plotkit/core'
 * const { values, format } = linearTicks(0, 1, 5)
 * console.log(values.map(format)) // ['0.0', '0.2', '0.4', '0.6', '0.8', '1.0']
 * ```
 */
export const linearTicks = (start: number, end: number, count: number): Ticks => {
  const low = Math.min(start, end)
  const high = Math.max(start, end)
  const step = roundStep((high - low) / Math.max(1, count))

  if (!Number.isFinite(step) || step <= 0) return NO_TICKS

  const values: number[] = []
  // Integers times the step: adding the step up would drift
  const last = Math.floor(high / step + 1e-6)

  // `+ 0` turns -0 into 0
  for (let index = Math.ceil(low / step - 1e-6) + 0; index <= last && values.length < 1000; index++) {
    values.push(step < 1 ? index / Math.round(1 / step) : index * step)
  }

  return { values, format: value => formatWithStep(value, step) }
}

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹'

const formatPower = (value: number): string => {
  const exponent = Math.floor(Math.log10(value) + 1e-9)

  if (exponent >= -3 && exponent <= 4) return String(Number(value.toPrecision(6)))

  const digits = [...String(Math.abs(exponent))].map(digit => SUPERSCRIPTS[Number(digit)]).join('')
  const mantissa = Number((value / 10 ** exponent).toPrecision(3))

  return `${mantissa === 1 ? '' : `${mantissa}×`}10${exponent < 0 ? '⁻' : ''}${digits}`
}

/**
 * Powers of ten between two positive values, with 2 and 5 times each when there is room; linear ticks inside one decade.
 *
 * @example
 * ```ts
 * import { logarithmicTicks } from '@plotkit/core'
 * console.log(logarithmicTicks(1, 1000, 4).values) // [1, 10, 100, 1000]
 * ```
 */
export const logarithmicTicks = (start: number, end: number, count: number): Ticks => {
  const low = Math.min(start, end)
  const high = Math.max(start, end)

  if (!(low > 0) || !Number.isFinite(high)) return NO_TICKS

  const decades = Math.log10(high / low)

  if (decades < 1) return linearTicks(low, high, count)

  const mantissas = decades * 3 <= count * 1.5 ? [1, 2, 5] : [1]
  const stride = Math.max(1, Math.ceil(decades / Math.max(1, count)))
  const values: number[] = []

  for (let exponent = Math.floor(Math.log10(low)); exponent <= Math.log10(high); exponent++) {
    if (exponent % stride !== 0) continue

    for (const mantissa of mantissas) {
      const value = mantissa * 10 ** exponent

      if (value >= low * (1 - 1e-9) && value <= high * (1 + 1e-9)) values.push(value)
    }
  }

  return { values, format: formatPower }
}
