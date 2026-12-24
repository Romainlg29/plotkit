/** Past this many degrees of freedom the distribution no longer changes to four digits. */
const MOST_FREEDOM = 1000
const HALVINGS = 60

/** How likely a value lies within `reach` of the middle of Student's distribution (Abramowitz and Stegun, 26.7.3 and 26.7.4). */
const readProbability = (reach: number, freedom: number): number => {
  const angle = Math.atan(reach / Math.sqrt(freedom))
  const [sine, cosine] = [Math.sin(angle), Math.cos(angle)]
  const isOdd = freedom % 2 === 1

  if (freedom === 1) return (2 * angle) / Math.PI

  let term = isOdd ? cosine : 1
  let sum = term

  for (let i = isOdd ? 3 : 2; i <= freedom - 2; i += 2) {
    term *= ((i - 1) / i) * cosine * cosine
    sum += term
  }

  return isOdd ? (2 / Math.PI) * (angle + sine * sum) : sine * sum
}

/**
 * How many standard errors around an estimate hold the true value with this confidence, given how many samples there are beyond
 * the numbers fitted.
 *
 * @internal
 */
export const readStudentQuantile = (confidence: number, freedom: number): number => {
  const whole = Math.max(1, Math.min(MOST_FREEDOM, Math.round(freedom)))
  let [low, high] = [0, 1]

  while (readProbability(high, whole) < confidence) high *= 2

  for (let i = 0; i < HALVINGS; i++) {
    const middle = (low + high) / 2

    if (readProbability(middle, whole) < confidence) low = middle
    else high = middle
  }

  return high
}
