/** A small seeded generator, so that every run of the browser checks draws the same picture. */
export const createRandom = (seed: number): (() => number) => {
  let state = seed

  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)

    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/** A noisy signal with a slow wave and rare spikes. */
export const createSignal = (count: number, seed = 1): Float32Array => {
  const random = createRandom(seed)
  const values = new Float32Array(count)
  let drift = 0

  for (let i = 0; i < count; i++) {
    drift += (random() - 0.5) * 0.02
    values[i] = Math.sin((i / count) * 40) * 0.6 + drift * 0.2 + (random() - 0.5) * 0.3 + (random() > 0.99995 ? 1.5 : 0)
  }

  return values
}

/** Two bell curves of points. */
export const createClusters = (count: number, seed = 2): { x: Float32Array; y: Float32Array } => {
  const random = createRandom(seed)
  const x = new Float32Array(count)
  const y = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    const radius = Math.sqrt(-2 * Math.log(random() + 1e-9))
    const angle = random() * Math.PI * 2
    const isFirst = random() < 0.6

    x[i] = (isFirst ? 35 : 65) + Math.cos(angle) * radius * (isFirst ? 9 : 6)
    y[i] = (isFirst ? 40 : 62) + Math.sin(angle) * radius * 8
  }

  return { x, y }
}

/** A few smooth bumps over a grid. */
export const createField = (columns: number, rows: number, phase = 0): Float32Array => {
  const values = new Float32Array(columns * rows)

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = column / columns
      const y = row / rows

      values[row * columns + column] = Math.sin(x * 9 + phase) * Math.cos(y * 7 - phase) + Math.exp(-((x - 0.7) ** 2 + (y - 0.35) ** 2) * 40)
    }
  }

  return values
}
