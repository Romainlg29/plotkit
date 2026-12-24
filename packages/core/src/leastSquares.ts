/** The best factors for some functions of x, and what they leave. */
export interface LeastSquaresFit {
  /** One factor per function. */
  readonly factors: Float64Array
  /** The inverse of the normal matrix, row by row: how uncertain the factors are, for a noise of 1. */
  readonly spread: Float64Array
}

/** Below this, next to the largest, a pivot is 0: two functions are the same for these samples. */
const SMALLEST_PIVOT = 1e-12

const swapRows = (matrix: Float64Array, columns: number, [first, second]: readonly [number, number]): void => {
  for (let column = 0; column < columns; column++) {
    const value = matrix[first * columns + column]!

    matrix[first * columns + column] = matrix[second * columns + column]!
    matrix[second * columns + column] = value
  }
}

const findPivot = (matrix: Float64Array, size: number, step: number): number => {
  const columns = size * 2
  let pivot = step

  for (let row = step + 1; row < size; row++) {
    if (Math.abs(matrix[row * columns + step]!) > Math.abs(matrix[pivot * columns + step]!)) pivot = row
  }

  return pivot
}

/** Turns the left half of the rows into the identity; the right half is then the inverse. */
const eliminate = (matrix: Float64Array, size: number): boolean => {
  const columns = size * 2
  const smallest = SMALLEST_PIVOT * Math.max(...matrix.map(value => Math.abs(value)))

  for (let step = 0; step < size; step++) {
    swapRows(matrix, columns, [step, findPivot(matrix, size, step)])
    const pivot = matrix[step * columns + step]!

    if (!(Math.abs(pivot) > smallest)) return false

    for (let column = 0; column < columns; column++) matrix[step * columns + column]! /= pivot

    for (let row = 0; row < size; row++) {
      const factor = matrix[row * columns + step]!

      if (row === step || factor === 0) continue

      for (let column = 0; column < columns; column++) matrix[row * columns + column]! -= factor * matrix[step * columns + column]!
    }
  }

  return true
}

/**
 * Sums over samples from which the best factors of some functions follow. Adding a sample allocates nothing, so a million are fine.
 *
 * @internal
 */
export class LeastSquares {
  readonly size: number
  /** What each function is worth at the sample to add: write it, then call `add`. */
  readonly row: Float64Array
  protected readonly products: Float64Array
  protected readonly targets: Float64Array

  constructor(size: number) {
    this.size = size
    this.row = new Float64Array(size)
    this.products = new Float64Array(size * size)
    this.targets = new Float64Array(size)
  }

  /** @hot */
  add(value: number, weight: number): void {
    const { size, row, products, targets } = this

    for (let i = 0; i < size; i++) {
      const weighted = row[i]! * weight

      targets[i]! += weighted * value
      for (let j = 0; j < size; j++) products[i * size + j]! += weighted * row[j]!
    }
  }

  /** Null when the samples do not tell the functions apart. */
  solve(): LeastSquaresFit | null {
    const { size, products, targets } = this
    const matrix = new Float64Array(size * size * 2)

    for (let row = 0; row < size; row++) {
      matrix.set(products.subarray(row * size, (row + 1) * size), row * size * 2)
      matrix[row * size * 2 + size + row] = 1
    }

    if (!eliminate(matrix, size)) return null

    const spread = new Float64Array(size * size)
    const factors = new Float64Array(size)

    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const value = matrix[row * size * 2 + size + column]!

        spread[row * size + column] = value
        factors[row]! += value * targets[column]!
      }
    }

    return { factors, spread }
  }
}
